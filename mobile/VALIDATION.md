# Mediary 0.3.0 · 双模式验证

## 补充：真实后端配置与安装包（2026-10-28）

- `.env.local` 已配置现有腾讯云 HTTPS 后端和用户提供的客户端 anon key；本地角色、有效期和生产配置校验通过，不在本文记录 key。
- 只读请求 `/auth/v1/settings` 返回 HTTP 200：邮箱启用、注册开放、自动确认邮箱关闭。`/healthz` 此次连接被重置，未确认健康端点状态。没有创建账号或发送邮件。
- TypeScript、Lint 通过。修正本地发布构建复用旧环境配置的问题：重新生成 JS bundle，并允许 Metro 重置转换缓存。
- 新包 `artifacts/mediary-cloud-20261028.apk`（68,437,449 字节）构建成功，签名验证通过；直接检查 APK 内业务 bundle，确认包含预期后端地址和配置的公开 key。`mediary-local-preview.apk` 同步更新。
- 手机登录、App 注册发信、验证邮件唤回与 PKCE 换取会话、会话恢复、真实云端读写仍待用户手机验收。以下旧记录描述当时状态，不代表当前配置。

## 补充：Android 模拟器启动验收（2026-10-16）

- 设备：`Medium_Phone_API_37.0`，Android 17 / API 37，x86_64；Emulator 37.2.12，Windows 10 build 19042。
- Windows Application 事件多次记录 `netsimd.exe` 因 `0xc000001d`（非法指令）退出；原启动还出现 QEMU CPU 线程无响应。单独切换软件图形或关闭 CPU 加速没有完成开机。
- 使用软件图形、关闭 Vulkan / BluetoothEmulation / WiFiPacketStream / Uwb / Nfc、跳过快照、保留 WHPX 并使用4核后，实际开机成功。`adb devices` 显示在线，`sys.boot_completed=1`；本次开机日志记录67788毫秒。未清空设备数据或修改 Windows 功能。
- `mediary-local-preview.apk` 安装返回 Success；已核对0.3.0 / versionCode 3，并确认 App 进程、前台 Activity 和首次使用页面截图。首次 `am start -W` 曾超时，后续截图确认页面已呈现。截图：`artifacts/mediary-emulator-startup.png`。
- 为用户保留首次隐私选择，没有代替用户接受、添加用药或清空记录；本次仅确认模拟器开机、安装与首次界面显示，不代表 SQLite 业务、提醒送达或真实云端验收完成。
- 可复用启动脚本：`scripts/emulator.ps1`。PowerShell语法检查及识别已有实例的分支通过；脚本使用上述已成功的兼容参数。TypeScript、Lint通过。

---

日期：2026-10-13（Asia/Seoul）。用户确认尚未创建云项目，本轮完成代码与迁移，未部署真实云服务。

## 本轮已通过

- 单元与数据库测试：27/27。原有本机规则、云端读写隔离、未知结果重试、读取回执后解除待确认状态、版本冲突拒绝、损坏数据不重置、公开密钥与 HTTPS 配置校验。
- 数据库测试实际执行 PostgreSQL WASM 引擎中的 SQL 迁移，使用测试 Auth schema／角色：匿名读取与执行被拒绝，A/B账号互不可见，跨账号提交和直接表写入被拒绝，CAS／回执／数据边界与清空隔离通过。这不等同于真实 Supabase Auth／Data API 验收。
- 访客端到端测试：6/6，包括原有5项业务流程与未配置云端时的账号页面／语言提示。
- 云端界面测试：3/3。使用真实 Supabase SDK、隔离浏览器和全部模拟 API，覆盖访客／A／B数据独立、刷新恢复会话、丢失写入确认后的单次提交、断网不写访客库、云端删除不影响其他数据、全局重试恢复原操作并允许后续修改。
- TypeScript、Lint：通过。Expo Doctor：21/21；只更新 SDK57 补丁版本，未跨 SDK 升级。
- 新增界面支持中、英、韩；静态翻译调用检查无缺失。
- Android release 与 debug 构建成功，两个包均显示 Mediary 0.3.0／versionCode 3，包名 com.medidiary.app，最低API24／目标API36，arm64-v8a和x86_64。
- 体验包签名验证通过（v2），包含 assets/index.android.bundle。打包映射中的 cloud.js 与 app.tsx 内容和最终源码一致，导出包与构建包哈希一致。

## 当前体验包

- artifacts/mediary-local-preview.apk：68,010,264字节。
- SHA256：D98D8EC614E45AE3B1B18EA40022220C0A69741A1087F12240073AFE1977875A。
- 使用开发签名，内置业务代码。当前没有云服务地址，因此账号入口说明未配置，访客功能可运行。
- 开发包 artifacts/mediary-development.apk：157,699,624字节；需要 Metro，包含新增原生模块。签名（v2）与导出哈希核对通过。
- 开发包 SHA256：10C008D25D227EC9736302EB231991DB5ECCC40F9A073E6E5E0F79C38879620A。

## 待真实环境验收

Supabase 云项目、真实邮件与验证回调、JWT和Data API权限、多设备联调、Android SecureStore实际恢复、SQLite与系统通知均待真实服务／设备验收。本轮 adb 未发现设备。访客转云端迁移、密码找回、账号注销、OCR和家人共享未提供。接入步骤见 backend/CLOUD-SETUP.md。

依赖审计仍有30项告警（19 high／11 moderate），不表示安全审计通过。浏览器云端测试不使用真实账号；数据同步不包括原微信账号。

---

## 历史：0.2.0 本机业务验证

以下为历史验收记录。相同文件名的安装包会被本轮构建覆盖，当前版本与哈希以上方记录为准。

日期：2026-10-09（Asia/Seoul）。

## 已通过

- 本机业务单元测试：19/19。共享领域规则与原项目源文件一致。
- 浏览器端到端验收：5个案例全部通过（边界4例和完整流程1例分批运行）。覆盖同意、多药保存、刷新持久化、整组打卡、历史快照、暂停、三语及语言刷新、删除、重复计划整组拒绝、未知保存锁定重试、多时间药删除单时段、混合备注保留。
- TypeScript：通过；Lint：通过；Expo Doctor：21/21。
- 静态界面翻译调用覆盖检查：无缺失；药名、剂量、备注保持原文。
- Android debug / release 构建成功；两个包均通过签名和导出哈希核对。
- APK显示名称 Mediary；包名 com.medidiary.app；0.2.0 / versionCode 2；最低API 24、目标API 36；arm64-v8a 与 x86_64。
- 独立体验包包含 assets/index.android.bundle；使用模板开发签名，不是正式商店签名。
- 原生包声明通知与精准闹钟权限；allowBackup=false；这不代替实际系统授权。

## 安装包

- 开发包 artifacts/mediary-development.apk：157,508,823字节；需要 Metro。
- 开发包 SHA256：E73FC46C4FC2613F01E7ECE859DFC8D77E7BBA188B73E1B4A15425BCC58450A5。
- 独立本机体验包 artifacts/mediary-local-preview.apk：67,238,380字节；内置业务JS。
- 体验包 SHA256：5337E186A6A110FCA8258DE444D51C66DD25B8FE79D63CC464654330F2089881。

## 业务边界

- 20项计划／每药6个时间；90天／最多1500条快照记录；历史每批100条。
- 原生采用SQLite存储，保留安全迁移旧本机存储路径；浏览器仍使用当前站点本地存储与Web Locks。
- 数据不会自动接续微信身份；本轮按用户确认先做本机业务。
- 原生提醒按已授权意图预排7天内最多64个时段；设置显示覆盖时间，每天打开续排。标记、编辑、暂停、时区同步及删除会重算或取消本 App 用药通知。

## 尚未验证／未接入

- 当前未连接Android设备，SQLite真机存取、通知权限、精准闹钟授权、实际送达、重启及时区变更恢复均待真机验收。
- Windows浏览器预览不发送系统提醒，不代表Android系统能力已验收。
- App专用登录／HTTPS服务未配置，OCR及模型整理、家人共享、账号绑定、微信旧数据接续及跨设备同步未接通。没有伪造识别或共享结果。
- npm审计仍报告30项告警（19 high、11 moderate），未执行会改变SDK兼容性的强制修复，此项不标记为通过。

## 测试隔离与本机环境

- 端到端测试使用新建、隔离的浏览器上下文及测试药名，不修改用户当前预览的数据。
- 本机使用独立微软JDK17.0.20.1、专属 C:\md-bafdd06f 构建缓存和同一短物理路径；源码仍在 mobile。
- 保留开发者桌面预览 http://127.0.0.1:8082/ 。


## 2026-10-28 账号生命周期增量

- 新增重发验证邮件、找回密码、PKCE 回调到设置新密码页、双邮箱确认变更、当前密码复核后的注销入口。错误反馈不把邮件提交当成邮箱已确认。
- 新增 deployment/account-service：签名校验邮件 Hook、SES 分类型模板、双邮箱 token 映射与按收件人去重、服务器认证与密码复核后 Admin 删除自身账号。管理密钥不进入 App。
- `npm run typecheck`、`npm run lint`、`npm test`（31项）通过。新增数据库级联删除 / 其他账号不受影响 / 旧身份不能重新写入断言，单独重跑通过。
- `playwright test --config playwright.cloud.config.ts account.spec.ts`：3项通过，使用真实 Auth SDK 与拦截的假网络；Windows 服务关闭挂起后仅停止8083测试进程，退出码0，保留8082预览。
- Python服务单元测试12项通过，含实际 standardwebhooks 签名/过期校验、双邮箱部分失败重试、越权/错误密码拒绝、限流。实际 SES SDK 初始化检查通过，未发真实邮件。
- 部署包：deployment/mediary-account-update-20261028.zip（不含任何实际密钥、数据库或虚拟环境）。部署步骤见 deployment/account-service/README.md。
- 未完成线上验收：新邮件模板审核及ID配置、服务与代理部署、原生手机PKCE及真实收件、专用测试账号注销。默认服务器只允许原生回调；本机预览用于UI和模拟测试。未重新打包APK。

## 2026-10-29 我的页面与账号切换

- “我的”改为顶部账号卡片与分组入口；语言、提醒、数据管理和关于信息移入二级页，账号与安全内分开显示修改邮箱和注销表单。
- 底部切换面板支持登录其他账号、访客模式；已登录时先确认退出，保留云端记录。其他账号仍需登录，不保存多账号会话。
- TypeScript 与 ESLint 检查通过；账号相关浏览器测试5项通过，覆盖邮件入口、密码回调、邮箱修改、注销、取消切换、退出切换与语言持久化。网络使用隔离的模拟后端，不发送真实邮件或删除真实账号。
- 已检查访客、登录与切换面板截图；保留8082电脑预览，未生成新版APK，原生显示与系统提醒仍需真机验收。
- 补充此前服务器验收状态（用户操作与截图确认）：三类SES模板审核通过，账号服务健康，代理与电脑回调已配置；电脑端找回密码、修改邮箱并再次登录、注销测试账号均通过。注销后数据库用户与状态记录对应，孤立状态计数为0。此项更新取代上方2026-10-28尚未完成的电脑端部署状态，不代表原生验证已完成。

## 2026-10-30 当前版本 APK

- 按用户要求沿用现有本机构建流程生成独立体验包，未修改业务代码或部署后端。TypeScript、Lint 通过，Android release 构建成功。
- 交付文件：`artifacts/mediary-20261030.apk`，68,485,885 字节；`mediary-local-preview.apk` 同步为本次构建。
- APK 签名 v2 验证通过；Mediary 0.3.0 / versionCode 3，包名 com.medidiary.app，最低 API24 / 目标 API36，arm64-v8a 与 x86_64。沿用开发签名。
- 确认 APK 内含业务 bundle、现有 API 域名、账号注销接口路径和 medidiary 原生回调；不记录任何密钥。
- SHA256：2A77FA47B9807D62DC646D912CCAB2572D20452FEC970DB5B58AA86D6EEB8876。
- 未操作真实账号，未安装到手机；Android 界面、原生邮件回调、精确闹钟权限与实际提醒送达仍需真机验收。
