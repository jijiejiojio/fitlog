/* PWA 的安装与离线壳。iOS 通过 Safari 的分享菜单完成“添加到主屏幕”。 */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js')
      .catch(error => console.warn('离线功能未启用：', error)));
  }
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (!standalone && isAppleMobile && !sessionStorage.getItem('fitlog-install-tip-dismissed')) {
    const tip = document.createElement('aside');
    tip.className = 'pwa-install-tip';
    tip.innerHTML = '想像 App 一样打开？点 Safari <b>分享</b>，选择“添加到主屏幕”。<button aria-label="关闭提示">×</button>';
    tip.querySelector('button').onclick = () => { sessionStorage.setItem('fitlog-install-tip-dismissed', '1'); tip.remove(); };
    document.body.append(tip);
  }
})();
