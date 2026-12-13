# 账号邮件模板

将以下三个文件中的 `api.example.com` 替换为自己的 Supabase Auth 域名，检查按钮和备用文字链接，再提交给邮件服务商审核。

| 模板 | 用途 | 对应服务器配置 |
| --- | --- | --- |
| [signup-confirmation.html](signup-confirmation.html) | 注册确认 | `SES_SIGNUP_ID` |
| [password-recovery.html](password-recovery.html) | 找回密码 | `SES_RECOVERY_ID` |
| [email-change.html](email-change.html) | 新旧邮箱确认 | `SES_EMAIL_CHANGE_ID` |

保留固定的 `/auth/v1/verify?{{confirmation_query}}` 路径和占位符。[账号服务](../account-service/README.md)根据邮件类型和允许的回调地址生成查询参数。配置完成后，用测试账号分别验证三种邮件流程。
