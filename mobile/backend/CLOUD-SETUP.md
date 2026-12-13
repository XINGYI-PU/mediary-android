# Mediary 云端模式接入

账号生命周期增量代码（2026-10-28）已准备：邮件重发、找回密码、修改邮箱、注销。服务器尚需部署，见 [账号服务部署说明](../../deployment/account-service/README.md)。不要把本地模拟测试通过视为线上已启用。

当前状态（2026-10-28）：沿用腾讯云现有自建 Supabase，地址为 `https://api.xingyipu.online`，无需创建新项目或重复部署。已将用户提供的客户端 anon key 写入未提交的 `mobile/.env.local`，本地角色与有效期检查通过；实际 `/auth/v1/settings` 返回 HTTP 200，邮箱登录启用、注册开放、邮箱自动确认关闭。此次 `/healthz` 请求连接被重置，未确认该端点状态。App 发起注册、收信、原生 PKCE 回调、会话恢复和真实云端读写仍待手机验收。此前服务器注册、发信、邮箱确认和密码登录成功来自用户交接记录。

下方“创建和配置 Supabase”为初始部署参考，不适用于重新搭建当前服务。现有邮件 Hook 使用腾讯云 SES 模板，并限定 `medidiary://auth/callback`；不要照搬下面的托管项目配置或添加浏览器回调。

## 创建和配置 Supabase

1. 在 [Supabase 控制台](https://supabase.com/dashboard) 创建项目，并选择合适的数据区域。
2. 在 SQL Editor 中执行 [20261013000100_mediary_modes.sql](supabase/migrations/20261013000100_mediary_modes.sql) 的全部内容一次。它创建业务表、账号读取策略和原子提交函数。已有生产库使用迁移流程，勿执行数据库 reset。
3. Auth 启用 Email 和 Confirm email；将最低密码长度设为12。配置用于真实邮件投递的邮件服务。
4. 在 Auth URL Configuration 添加精确回调 `medidiary://auth/callback`。本机浏览器联调另加 `http://127.0.0.1:8082/auth/callback` 与 `http://localhost:8082/auth/callback`；正式 Web 部署使用自己的 HTTPS 回调和 Site URL。保持确认邮件模板使用官方 ConfirmationURL。PKCE 验证需回到发起注册的 App／浏览器，以读取本机验证器。

## 配置 App

复制 `mobile/.env.example` 为未提交的 `mobile/.env.local`，填写两个客户端公开值：

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://你的项目.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=你的客户端publishable_key
```

这两个值来自项目 Connect／API 设置。App 不使用数据库密码、service_role 或 secret key；服务端权限由 RLS 和认证身份控制。旧版 anon JWT 也受支持，但仅接受 role=anon 的客户端密钥。正式构建要求 HTTPS；开发预览只对本机回环和 Android 模拟器宿主地址允许 HTTP。

重启项目 Expo 预览：

```powershell
Set-Location -LiteralPath 'C:\Users\Administrator\Desktop\药盒助手\mobile'
npm.cmd run preview
```

原生包内的配置在构建时写入；更改配置后重新执行 `npm.cmd run android:preview` 并安装新包。未配置云项目的当前 APK 仍然只能实际使用访客业务。本机 Docker 栈只用于开发，不能替代公网云服务。

## 使用与验收

打开“我的 → 管理账号与模式”，注册并验证邮箱，再登录。首次登录读取空的账号数据，原有访客数据继续保留。确认数据说明后可以添加计划、编辑、记录与删除。另一个设备登录同一账号并刷新，应读取相同云端数据。

云端读取与保存需要联网。没有离线队列或本地用药缓存；失败提示重试，不显示成功，也不向访客数据库写入。界面已读取的数据在进程内暂存；通知系统还会保存用户授权安排的提醒内容。退出会清除账号界面并停止本机提醒，云端记录保留。

删除当前账号用药数据仅清空该账号业务快照，不删除登录账号、不影响其他账号或访客数据。访客转云端的批量迁移尚未提供；切换不会自动上传或合并。

部署后仍需验收实际注册／邮件验证、JWT/RLS、Android SecureStore 会话恢复、账号 A/B 权限、双设备并发、网络断开与恢复、真机通知，以及 App 重启后云端读取。代码测试使用 PostgreSQL WASM 引擎模拟 Auth schema／角色，界面测试模拟 API，不能替代这些真实服务测试。

实现参考：[Supabase React Native Auth](https://supabase.com/docs/guides/auth/quickstarts/react-native)、[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)、[Expo SecureStore SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/securestore/)。
