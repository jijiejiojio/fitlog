/* FitLog 的浏览器端数据适配器。
 * enabled=false 时整个应用维持 LocalStorage 演示模式；开启后使用 Supabase 匿名会话及 RLS。
 */
(function () {
  const config = window.FITLOG_SUPABASE_CONFIG || {};
  let client, userId, timer, syncListener = () => {};
  const empty = () => ({ exercises: [], history: [], draft: null, unit: 'kg' });
  const db = () => client;

  function configured() {
    return Boolean(config.enabled && config.url && config.publishableKey && window.supabase);
  }
  async function start() {
    if (!configured()) return { mode: 'local' };
    client = window.supabase.createClient(config.url, config.publishableKey);
    let { data: { session } } = await client.auth.getSession();
    if (!session) {
      const { data, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
    }
    userId = session.user.id;
    // 只读取档案，不在登录瞬间写库；匿名访客首次进入保持空数据。
    const { data: profile, error: profileError } = await db().from('profiles').select('*').eq('id', userId).maybeSingle();
    if (profileError) throw profileError;
    const state = await pull(profile || {});
    return { mode: 'remote', state, empty: !state.exercises.length && !state.history.length && !state.draft };
  }
  async function pull(profile) {
    const [{ data: exercises, error: exerciseError }, { data: workouts, error: workoutError }] = await Promise.all([
      db().from('exercises').select('*').order('created_at'),
      db().from('workouts').select('*').order('performed_on', { ascending: false })
    ]);
    if (exerciseError || workoutError) throw exerciseError || workoutError;
    const ids = workouts.map(w => w.id);
    if (!ids.length) return { exercises: exercises.map(fromExercise), history: [], draft: profile.draft || null, unit: profile.unit || 'kg' };
    const [{ data: items, error: itemError }, { data: sets, error: setError }] = await Promise.all([
      db().from('workout_exercises').select('*').in('workout_id', ids).order('position'),
      db().from('workout_sets').select('*').in('workout_id', ids).order('position')
    ]);
    if (itemError || setError) throw itemError || setError;
    const history = workouts.map(w => ({
      id: w.id, date: w.performed_on, name: w.name,
      exercises: items.filter(i => i.workout_id === w.id).map(i => ({
        exerciseId: i.exercise_id, name: i.exercise_name,
        sets: sets.filter(s => s.workout_id === w.id && s.workout_exercise_id === i.id)
          .map(s => ({ weight: Number(s.weight_entered ?? s.weight_kg), unit: s.entered_unit === 'lb' ? 'lb' : 'kg', reps: s.reps, rpe: s.rpe || '' }))
      }))
    }));
    return { exercises: exercises.map(fromExercise), history, draft: profile.draft || null, unit: profile.unit || 'kg' };
  }
  function fromExercise(row) { return { id: row.id, name: row.name, muscle: row.muscle_group, equipment: row.equipment, icon: row.icon || '🏋️', media: row.has_media, previous: row.previous_hint || '', isDefault: false }; }
  // 早期演示数据使用 bench、w1 这类固定 ID；迁移到云端前按当前用户命名空间化，避免不同用户发生主键冲突。
  function prepareLocalState(state) {
    const prefix = `${userId}:`;
    const exerciseMap = new Map();
    state.exercises.forEach((exercise, index) => {
      const oldId = exercise.id;
      if (!exercise.isDefault && !String(exercise.id).startsWith(prefix)) exercise.id = `${prefix}exercise:${oldId || index}`;
      exerciseMap.set(oldId, exercise.id);
    });
    state.history.forEach((workout, index) => {
      if (!String(workout.id).startsWith(prefix)) workout.id = `${prefix}workout:${workout.id || index}`;
      workout.exercises.forEach(entry => { entry.exerciseId = exerciseMap.get(entry.exerciseId) || entry.exerciseId; });
    });
    return state;
  }
  function report(status, error) { syncListener({ status, error }); }
  function onSync(listener) { syncListener = typeof listener === 'function' ? listener : () => {}; }
  function scheduleSync(state) {
    if (!client || !userId) return;
    clearTimeout(timer);
    report('syncing');
    timer = setTimeout(() => push(state).then(() => report('synced')).catch(error => report('error', error)), 800);
  }
  async function push(state) {
    const exerciseRows = state.exercises.filter(e => !e.isDefault).map(e => ({ id: e.id, owner_id: userId, name: e.name, muscle_group: e.muscle, equipment: e.equipment, icon: e.icon, has_media: !!e.media, previous_hint: e.previous || '' }));
    if (exerciseRows.length) {
      const { error } = await db().from('exercises').upsert(exerciseRows, { onConflict: 'id' });
      if (error) throw error;
    }
    const knownExercises = await db().from('exercises').select('id');
    const staleExercises = (knownExercises.data || []).map(x => x.id).filter(id => !exerciseRows.some(x => x.id === id));
    if (staleExercises.length) await db().from('exercises').delete().in('id', staleExercises);
    const workoutRows = state.history.map(w => ({ id: w.id, owner_id: userId, name: w.name, performed_on: w.date }));
    if (workoutRows.length) {
      const { error } = await db().from('workouts').upsert(workoutRows, { onConflict: 'id' });
      if (error) throw error;
    }
    const knownWorkouts = await db().from('workouts').select('id');
    const staleWorkouts = (knownWorkouts.data || []).map(x => x.id).filter(id => !workoutRows.some(x => x.id === id));
    if (staleWorkouts.length) await db().from('workouts').delete().in('id', staleWorkouts);
    for (const workout of state.history) await replaceWorkoutDetails(workout);
    const { error: profileError } = await db().from('profiles').upsert({ id: userId, draft: state.draft, unit: state.unit || 'kg', updated_at: new Date().toISOString() });
    if (profileError) throw profileError;
  }
  async function replaceWorkoutDetails(workout) {
    const { data: existing } = await db().from('workout_exercises').select('id').eq('workout_id', workout.id);
    const old = (existing || []).map(x => x.id);
    if (old.length) await db().from('workout_exercises').delete().in('id', old);
    const entries = workout.exercises.map((e, position) => ({ id: `${workout.id}:e:${position}`, workout_id: workout.id, owner_id: userId, exercise_id: e.exerciseId, exercise_name: e.name, position }));
    if (!entries.length) return;
    let { error } = await db().from('workout_exercises').insert(entries); if (error) throw error;
    const rows = workout.exercises.flatMap((e, ep) => e.sets.map((s, sp) => {
      const unit = s.unit === 'lb' ? 'lb' : 'kg';
      const entered = Number(s.weight || 0);
      const kg = Math.round((unit === 'lb' ? entered * 0.45359237 : entered) * 100) / 100;
      return { id: `${workout.id}:s:${ep}:${sp}`, workout_id: workout.id, workout_exercise_id: entries[ep].id, owner_id: userId, position: sp, weight_kg: kg, weight_entered: entered, entered_unit: unit, reps: Number(s.reps), rpe: s.rpe === '' ? null : Number(s.rpe) };
    }));
    if (rows.length) { ({ error } = await db().from('workout_sets').insert(rows)); if (error) throw error; }
  }
  async function getAccount() {
    if (!client) return { mode: 'local' };
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    return { mode: 'remote', email: data.user?.email || '', isAnonymous: Boolean(data.user?.is_anonymous) };
  }
  async function linkEmail(email) {
    const { error } = await client.auth.updateUser({ email }, { emailRedirectTo: window.location.href });
    if (error) throw error;
  }
  async function sendLoginLink(email) {
    const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href, shouldCreateUser: false } });
    if (error) throw error;
  }
  window.FitLogRemote = { start, scheduleSync, prepareLocalState, onSync, getAccount, linkEmail, sendLoginLink, empty };
})();
