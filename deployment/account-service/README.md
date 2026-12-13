# 账号服务部署与验收

本例面向已有的自托管 Supabase，支持重发验证邮件、找回密码、变更邮箱和账号注销。文中的域名、目录、服务端口均为示例。部署前请按自己的环境调整。

## 1. 配置发件地址和模板

先将[邮件模板](../email-templates/README.md)中的 `api.example.com` 替换为自己的 Auth 域名，再使用自己的腾讯云 SES 账号申请模板。在服务器的 `/opt/mediary-supabase/.env` 文件中配置以下字段。将示例值替换为已验证的发件地址及审核通过的模板编号。

```dotenv
SES_FROM_EMAIL="Mediary <noreply@example.com>"
SES_SIGNUP_ID=
SES_RECOVERY_ID=
SES_EMAIL_CHANGE_ID=
```

服务器还需单独配置 `SERVICE_ROLE_KEY`、`secrets/tencent-ses.json` 和 `secrets/send-email-hook.secret`。不要把这些值写进客户端或提交到仓库。

## 2. 上传代码、创建新服务

将 `account-service/` 的代码上传至 `/opt/mediary-supabase/account-service/`。不要上传本地 `.venv`、任何凭据或数据库。原来的 `/opt/mediary-supabase/mail-hook/app.py` 和 8090 服务保留以供回退。

以下命令在服务器执行：

```bash
cd /opt/mediary-supabase
install -d -m 700 account-service/state
python3 -m venv account-venv
account-venv/bin/pip install -r account-service/requirements.txt
cd account-service
../account-venv/bin/python -m unittest -v test_app.py test_configure.py
../account-venv/bin/python configure.py
```

`configure.py` 从服务器的 `.env` 读取发件地址、模板编号及 `SERVICE_ROLE_KEY`，以 0600 权限生成 `secrets/account-service.json`。它不打印密钥、不修改原 `.env`、不覆盖已有配置。只在服务器本机运行；不要把生成的 JSON 发到聊天或 App。它沿用 `secrets/tencent-ses.json` 的 `secretId/secretKey` 和现有 Hook 签名文件。

配置默认 Auth 网关为 `http://127.0.0.1:8000/auth/v1`。确保与现有网关路径一致。确认现有 Compose 中 Auth 的 `GOTRUE_MAILER_SECURE_EMAIL_CHANGE_ENABLED` 为 `true`；若需要改动，应在现有覆盖文件中设置后仅重建 Auth 服务，保持已有邮件 Hook 设置不变。不关闭安全邮箱变更。

确认业务表仍有 `mediary_states.user_id -> auth.users.id ON DELETE CASCADE` 外键（现有迁移已定义）；账号删除依赖此外键清理业务数据。如线上结构不同，先修复迁移再开放注销。

```bash
install -m 644 mediary-account.service /etc/systemd/system/mediary-account.service
systemctl daemon-reload
systemctl enable --now mediary-account.service
curl --fail http://127.0.0.1:8091/healthz
```

健康检查只证明服务启动，不证明邮件或删除流程成功。服务仅监听回环地址8091，不在公网开放端口。当前服务器凭据属于 root，因此服务沿用 root 读取，使用 systemd 文件系统限制，仅允许写入自己的 state 目录。

## 3. 接入现有 Caddy

先备份 `/opt/mediary-proxy` 中实际使用的 Caddyfile。只修改现有 `api.example.com` 站点：

1. 把 `/hooks/send-email` 的原上游8090改为8091，保留原上游主机名 / IP。
2. 增加精确路径 `/account/delete` 到同一8091上游；**保留完整路径**，不要使用会剥离路径的 `handle_path`。
3. 保留 `/auth/v1/*`、`/rest/v1/*`、`/healthz` 和其他路径的原配置。

若现有 Caddy 使用宿主机网络，对应片段为：

```caddyfile
handle /hooks/send-email {
    reverse_proxy 127.0.0.1:8091
}
handle /account/delete {
    reverse_proxy 127.0.0.1:8091
}
```

如果原 Caddy 上游不是127.0.0.1，请沿用原主机地址，只改端口。按现有 Compose 的实际服务名与挂载路径执行 `caddy validate`，通过后再 `caddy reload`。不能重写整个代理配置。Supabase 的 Hook URL 仍是原 `/hooks/send-email`，无需更换签名密钥。

未登录检查（应返回401，不触发删除）：

```bash
curl -i -X POST https://api.example.com/account/delete \
  -H 'Content-Type: application/json' -d '{}'
```

## 4. 回调与浏览器预览

默认仍只接受 `medidiary://auth/callback`。正式邮件验证应在发起请求的同一 App、同一设备打开，以使用本机 PKCE verifier。不要把回调放开为任意域名。Hook 只额外接受格式合法的可选 `sb_flow_id` 参数；App 也支持该参数，默认 SDK 不会附加它。

本机8082预览可检查页面，但默认线上配置不允许该 Web 邮件回调；失败提示是预期的。若需要真实 Web 联调，需同时在 Auth 的额外重定向白名单和本服务 `allowed_redirects` 中加入精确的 `http://127.0.0.1:8082/auth/callback`，在 `web_origins` 中加入 `http://127.0.0.1:8082` 后重启新服务。只在受控开发期间启用，结束后移除。另一台设备上的127.0.0.1不是这台电脑。不要改动生产 SITE_URL。

## 5. 用专门测试账号验收

- 未确认账号：注册后点击重发，收到有效邮件，同一设备打开后登录；60秒内重复点击提示等待；失效链接可返回重发。
- 找回密码：从已登出状态申请，在同一设备打开，进入设置新密码，验证短密码 / 两次不同密码；成功后退出，用新密码登录并确认旧密码被拒绝。
- 修改邮箱：先检查当前邮箱；向新邮箱申请后，旧邮箱仍显示有效；分别确认两封邮件，刷新 / 重新登录后显示新邮箱。重复点击与过期链接不应误报成功。
- 注销：仅用可丢弃的测试账号，先添加一条云端计划；取消确认不能删除；错误密码被拒绝；正确密码确认后删除 auth 用户、会话和该用户的 `mediary_states`，退出并清除本机该账号提醒；本机访客数据保留；测试账号旧凭据不能登录。服务从 `/user` 校验身份，忽略客户端提供的任何 user_id。
- 断网、邮件服务失败、删除服务不可达时显示错误，不声称已完成。注销请求超时可能已被服务器处理，应重新登录确认状态，不能假定账号仍在。

注销不是“删除全部用药数据”，它删除账号本身。账号删除不会远程移除其他设备已安排的离线通知；其他设备需要联网刷新并清理。备份保留按现有服务器备份策略处理；不要宣称删除同时擦除离线备份。

## 回退与实现边界

恢复 Caddy 备份，把邮件路径改回8090，移除新注销路由并 reload；停止 `mediary-account`。不要删除原邮件服务。无需数据库 schema 变更。回退不能恢复已注销账号。

邮件按收件人和 token 摘要持久化去重，避免双邮箱中第一封成功、第二封失败时再次发第一封；服务必须保持一个 worker。SES 成功后进程崩溃 / 网络结果未知仍可能重复投递，不保证 exactly-once。去重只存摘要与时间；删除限流只存用户 ID 和时间。不要记录请求体、密码、JWT 或邮件验证链接。新服务不启用 access log；已有代理日志也不能新增 Authorization / 请求体日志。

邮件 token 对应关系依据 [Supabase Send Email Hook 文档](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook)：旧邮箱用 `token_hash_new`，新邮箱用 `token_hash`。所有管理权限只存在服务端。
