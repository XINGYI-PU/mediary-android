# 药盒助手独立 Docker 后端

Expo 在本机运行；此目录使用固定版本的 Supabase CLI 管理 Docker 容器，提供 PostgreSQL、Auth、数据 API、Storage、Realtime 和本地测试邮件。采用 CLI 官方生成的配置，不另外维护一套 Supabase Compose 文件。

这是本地开发环境。Docker 隔离不会自动把它变成云端服务。上线时需另行选择托管 Supabase 或按官方自托管方案部署、配置 HTTPS、邮件、备份和权限。

## 隔离设置

- 项目 ID：`medi-diary-mobile`，容器和持久化资源按项目区分。
- 专用桥接网络：`medi-diary-mobile-local`，带项目所有权标签。
- 专用端口：API 56321、PostgreSQL 56322、Studio 56323、测试邮件 56324。
- 预留辅助端口：shadow DB 56320、analytics 56327、edge debugger 56328、pooler 56329；后两类服务默认关闭。
- 网络默认只向电脑回环地址 127.0.0.1 发布端口。App 真机通过 Android USB/adb 访问。
- 脚本只停止此项目，保留数据；不会使用停止所有项目、删除卷或 Docker 全局清理命令。
- 如果另一个项目已经使用这些端口，启动会报告端口冲突。不要停止它；需要为此配置和脚本统一选择另一组端口。
- 此隔离用于避免项目依赖、端口和数据互相干扰；共享同一 Docker 引擎的项目仍共享主机资源。

## 本机条件

需要 Node.js、运行中的 Docker Desktop（Linux 容器）和 Docker 可用的 WSL 2 后端。

2026-10-09 检查结果：此电脑为 Windows 10 Pro 20H2 / build 19042，未检测到 Docker 或 WSL。当前 Docker Desktop 官方 Windows 10 最低要求为 22H2 / build 19045，WSL 最低版本为 2.1.5。系统条件满足后再安装 Docker Desktop；本项目脚本不修改 Windows 功能、不升级系统、不重启电脑。

也可把后端放到已有 Docker 的 Linux 主机，但下面的 PowerShell 启停脚本面向 Windows 本地开发；远程主机需单独配置 CLI、网络和到 App 的连接。

## 启动

在 PowerShell 中执行：

```powershell
Set-Location -LiteralPath 'C:\Users\Administrator\Desktop\药盒助手\mobile\backend'
npm.cmd ci
npm.cmd run check
npm.cmd run start
npm.cmd run status
```

第一次启动会下载 Docker 镜像，需要网络和磁盘空间。API 地址为 http://127.0.0.1:56321，Studio 为 http://127.0.0.1:56323，邮件测试页面为 http://127.0.0.1:56324。本地测试邮件在该页面查看，不会真正发到外部邮箱。

Auth 已开启邮箱验证、刷新令牌轮换，关闭匿名注册及短信注册。最低密码长度 12。数据库自动暴露新表已关闭；创建业务表后需显式授予权限并添加 RLS 策略。

## App 联调

后端启动后：

```powershell
npm.cmd run mobile:env
npm.cmd run mobile:usb
```

`mobile:env` 仅把 API URL 和客户端可公开密钥写入上一级 App 的 `.env.local`；已存在的文件不会被覆盖。不会把数据库密码、Secret key 或 Service role key 写进 App。

`mobile:usb` 在单台已授权 Android 设备上转发后端端口；多设备时执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\dev.ps1 -Action MobileUsb -DeviceId <设备编号>
```

Expo 继续使用原来的 `mobile` 下的开发命令。Android 模拟器也可用宿主地址 `http://10.0.2.2:56321`。真机中的 localhost 指向手机；使用上述 USB 转发后才可使用 127.0.0.1。

App 已接入 Supabase SDK 和访客／用户模式页面。业务数据库迁移在 `supabase/migrations/20261013000100_mediary_modes.sql`，新本地栈启动时由 CLI 应用迁移；已有栈需先运行 `node_modules\@supabase\cli-windows-x64\bin\supabase.exe migration up --local`。不要重置已有数据库来应用迁移。

真正的云端部署与 App 配置见 [CLOUD-SETUP.md](./CLOUD-SETUP.md)。当前未创建云项目，也没有迁移微信数据。账号设计及后续范围见 [AUTH-DESIGN.md](./AUTH-DESIGN.md)。

## 停止及验证

```powershell
npm.cmd run stop
```

`check` 验证项目 ID、固定端口和 CLI 版本，不会启动 Docker。实际容器运行、数据持久化、端口隔离和双用户权限测试必须等 Docker 可用后再验收。不要使用本地开发栈作为公网生产服务。

参考：
- [Supabase 本地开发](https://supabase.com/docs/guides/local-development)
- [CLI 配置](https://supabase.com/docs/guides/local-development/cli/config)
- [Docker Windows 要求](https://docs.docker.com/desktop/setup/install/windows-install/)
