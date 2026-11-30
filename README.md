# FitLog V1.0

可部署的 FitLog 训练记录前端，包含本地演示模式与可选 Supabase 同步。

## 本地预览

直接双击 `index.html`。未配置 Supabase 时，所有数据仅存储在当前浏览器。

## 文档

- [需求规格](docs/01-需求规格说明.md)
- [技术设计与数据模型](docs/02-技术设计与数据模型.md)
- [部署说明](docs/03-上线部署指南.md)

## 安全边界

将 Supabase 的 publishable / anon key 放入 `supabase-config.js` 并随静态站点发布；不要提交 service-role key，也不要关闭 RLS。
