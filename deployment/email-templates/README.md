# 注册验证邮件模板

2026-10-28 增量：新增 `password-recovery.html`（找回密码）和 `email-change.html`（新旧邮箱确认）。两份模板尚需提交 SES 审核并填写真实 ID；部署代码与步骤见 [账号服务](../account-service/README.md)。现有注册模板226040按交接记录已上线；下方旧状态记录仅供历史参考。

腾讯云模板首次提交 ID：226040。首次审核拒绝原因：完整 URL 作为变量，未保留固定域名。

修订模板 signup-confirmation.html 固定使用：

`https://api.xingyipu.online/auth/v1/verify?{{confirmation_query}}`

后续邮件 API 接入须传入 confirmation_query，仅包含 Supabase 注册验证所需的查询参数，不传完整 URL。使用 URLSearchParams 编码参数；按 Supabase Send Email Hook 的实际 payload 构造 token_hash、验证类型与允许的回调地址，完成端到端测试。禁止直接透传客户端提供的任意回调地址。

本模板仅用于注册验证；密码恢复、邮箱变更需要单独模板与相应行为。

当前状态：修订文件已准备，尚未确认重新上传及审核通过。HTTPS、Auth 外部 URL 和 App 回调仍待配置，模板生成不代表链接已可访问。
