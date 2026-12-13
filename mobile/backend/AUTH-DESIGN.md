# 药盒助手账号系统方案

## 当前状态

App 为 Expo SDK 57 / React Native 0.86 / TypeScript。已实现访客本地存储、邮箱注册与验证回调、密码登录、会话恢复与退出，以及按账号保存业务快照的 Supabase 适配与 SQL 迁移。当前未创建真实云项目；找回密码、昵称修改、注销账号与微信身份迁移仍属后续范围。旧微信账号不能直接当作 App 登录会话。

本轮为保留既有原子业务规则，使用 `public.mediary_states` 每账号一份版本化快照，包含计划、历史与业务回执。客户端只有本账号读取权限；唯一写入接口 `mediary_commit` 检查服务端认证身份、锁行、比较版本及防重复请求。权限和事务已用 PostgreSQL WASM 引擎验证；真实 Supabase 的邮件、JWT 和多设备联调仍待部署验收。以下多表设计保留为后续演进方案。

## 组件和职责

Expo App 调用 Supabase Auth 完成注册、登录、邮箱验证、找回密码和退出。Supabase Auth 维护账号、身份、密码哈希和会话。数据库使用 RLS 验证当前用户可访问哪些数据；需要管理员能力的操作由后端函数处理。

Docker 运行本地开发服务。上线时需部署正式后端、HTTPS 和真实邮件/SMS 服务，不能把本地默认凭据和开发栈直接暴露到公网。

## 第一版

邮箱 + 密码登录、注册、邮箱验证、退出已实现；密码重设、昵称编辑和注销账号尚未实现。开发时在本地邮件页面查看验证邮件。手机号验证码、Apple/Google/微信登录可后续接入。

App 启动时先恢复会话，在恢复结束前显示加载状态，避免短暂打开受保护页面。监听会话变化和 App 前后台状态，刷新令牌；退出或切换用户时取消上一账号的请求/订阅并清理该账号缓存。

邮箱验证及重设密码需要 App 回调处理。预留的精确地址：
- `medidiary://auth/callback`
- `medidiary://auth/reset-password`

注册验证回调页面与 PKCE 令牌交换已实现；重设密码回调仍未实现。收到回调必须由 Auth SDK 完成交换，不能仅凭 URL 认定登录成功。

## 表设计

| 表 | 用途 | 关键字段 |
| --- | --- | --- |
| Auth 管理的 auth.users | 登录账号 | id（UUID）、认证邮箱/手机号及身份 |
| public.profiles | 普通个人资料 | id（关联 auth.users.id）、display_name、avatar_path、locale、created_at |
| public.medications | 药品 | id、user_id、name、dose、created_at |
| public.medication_plans | 服药计划 | id、user_id、medication_id、times、timezone、status |
| public.dose_records | 每次服药记录 | id、user_id、plan_id、scheduled_at、status、药名/剂量快照 |
| public.care_relationships（后续） | 家人授权 | owner_user_id、caregiver_user_id、可执行操作、状态、到期时间 |
| private.account_links（迁移时） | 已验证的旧微信账号绑定 | user_id、provider、provider_app_id、external_subject |

以上为建议名称，迁移时应根据现有领域规则确认字段。业务关系应使用 UUID 用户 ID；邮箱、手机号、昵称不作为永久主键。Auth 管理密码，profiles 不增加自建 password 字段。

## 权限边界

对业务表开启 RLS 并显式授予最小权限。默认仅 authenticated 用户可操作属于自己的行，条件使用服务端认证身份 `auth.uid()`。插入和更新也要检查归属，不能只做读取过滤。

计划关联药品、记录关联计划时，要同时约束被引用对象属于同一用户；不能只校验当前行的 user_id。创建索引、外键和唯一约束，确保重试不会重复插入同一剂次记录。

家人使用各自账号，通过被照护者主动接受的授权获得指定访问范围。邀请需有随机令牌、期限和一次性使用约束；接受授权、撤销和权限变更由后端事务处理。撤销授权后数据库立即拒绝后续访问，App 清理共享缓存。

管理员身份只由服务端分配。用户可编辑的 profiles 或 user_metadata 不能授予管理员权限。管理后台应由后端验证管理员权限，并对关键操作留审计记录；不能把 service role / secret key 放入 App。

## 旧微信账号和注销

绑定旧微信账号前，同时验证当前 App 账号和旧微信身份。不要按昵称、用户自填 OPENID 或未验证手机号合并账号。绑定表放在非公开 schema，身份命名空间与外部 ID 建唯一约束，迁移使用可重试事务并保留审计信息。

注销先验证近期登录，停止提醒/推送任务，撤销共享，清理用户文件和业务资料，再由服务端调用 Auth 管理接口完成删除。列清保留/删除范围并由用户确认。已签发的 JWT 可能在过期前仍有效，敏感操作应额外检查当前账号/会话状态；不能只在 profiles 标记删除。

## 验收顺序

1. 未登录不能读取业务数据；注册、验证、登录和找回密码正常。
2. A/B 两个账号分别创建数据，读取和修改对方 ID 均被拒绝。
3. A 不能把药品/计划/记录关联到 B 的对象，也不能更新归属绕过权限。
4. 重启 App 能恢复登录；会话过期、后台返回、退出与账号切换清理正确。
5. 家人接受授权后只能执行指定操作，撤销后立即拒绝访问。
6. 微信绑定不会把未验证身份的数据误合并。
7. 注销后的提醒、共享、文件和 Auth 身份按约定停止/删除。

参考：
- [Supabase React Native Auth](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [用户资料和 Auth 用户关联](https://supabase.com/docs/guides/auth/managing-user-data)
- [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [App 回调](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
