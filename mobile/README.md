# Mediary · 访客与用户双模式

> **闭源开发目录** · Android 安装包和说明发布在 [mediary-android](https://github.com/XINGYI-PU/mediary-android)。私有仓库包含源码和部署文件，[APK 与校验文件](https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview) 同时在小程序仓库公开提供。当前[体验版](https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview)使用 2026-10-30 的开发签名构建。微信小程序的 MIT 许可仅覆盖相应开源内容。此目录的 LICENSE 保留 Expo 原始许可声明。

React Native 0.86 / Expo SDK 57 / TypeScript / Expo Router。App 显示名称为 Mediary，Android 应用标识保持 com.medidiary.app。

## 已实现

- 同时段多药添加、共用疗程与备注、单药最多6个时间、最多20项计划。
- 时段编辑与删除、逐药完整计划编辑与删除、暂停及恢复；其他时间和历史快照按原有规则保留。
- 今日安排与进度、整组服药／跳过确认，重复记录不新增或覆盖。
- 历史按日期与时间分组，保留当时药名、剂量、备注、实际记录时间与时区；90天／1500条边界，按100条加载。
- 未知保存结果锁定同一提交并重试，跨表单快照冲突拒绝；浏览器使用 Web Locks 串行写入。
- 中文、英文、韩文与跟随系统语言；药名、剂量和备注保持原文。
- 隐私同意、删除当前模式的用药数据。
- Android 使用 SQLite 持久存储，兼容迁移已存在的早期本机数据；浏览器保留当前站点的本地存储。
- 原生用药提醒可按用户授权预排、取消与重排，暂停／编辑／打卡后刷新对应任务；数据删除时清理本 App 的用药通知。

## 处方识别导入（分步接入）

2026-10-20：第一步已加入“计划 → 处方识别导入”，支持相册选图、拍照、预览、移除图片，以及相机权限提示。提供中英韩文界面。当前图片仅用于本地预览，不上传、不写入用药数据库；OCR、文字校对、模型整理与确认导入页面尚未接入。

新增 `expo-image-picker` 原生依赖，现有 APK 需要重新构建安装后才能验收。相册、相机授权/拒绝、取消选择、替换图片及真机预览仍待设备验证。后续识别服务应使用 App 的鉴权接口，不能直接调用依赖微信身份的小程序云函数。

## Windows 本地预览

```powershell
Set-Location -LiteralPath 'C:\Users\Administrator\Desktop\药盒助手\mobile'
npm.cmd run preview
```

地址：http://127.0.0.1:8082/ 。浏览器以440像素手机宽度展示，支持添加、编辑、记录、刷新保留与语言切换。数据只属于当前浏览器站点；127.0.0.1 和 localhost 的存储分别独立。

## Android 安装包

### 本机模拟器启动

此电脑使用 Emulator 37.2.12 时，Windows 日志记录 `netsimd.exe` 非法指令退出（`0xc000001d`）。可先关闭已有模拟器及崩溃对话框，再从 `mobile` 目录执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\emulator.ps1
```

脚本默认启动 `Medium_Phone_API_37.0`；其他设备可加 `-AvdName <AVD标识>`。仅为该次启动使用软件图形渲染，关闭 Vulkan、蓝牙、UWB、NFC 和 netsim Wi-Fi 后端，保留旧版 Wi-Fi 后端及 CPU 加速；跳过快照，不清空设备数据或修改系统功能。启动日志保存在 `artifacts`。这些参数用于界面开发，不用于验收上述无线功能。

出现 Android 桌面后，将 `artifacts/mediary-local-preview.apk` 拖到模拟器中安装，即可打开 Mediary。需要源码热更新时执行 `npm.cmd run android`。

- 开发包：artifacts/mediary-development.apk，需要电脑 Metro。
- 本机体验包：artifacts/mediary-local-preview.apk，内置业务代码，运行不依赖 Metro；使用开发签名，未作为正式商店发布包。

```powershell
npm.cmd run android:build
npm.cmd run android:preview
npm.cmd run android:devices
```

连接并授权一部 Android 手机，或启动可运行的模拟器。开发联调执行 npm.cmd run android。仅安装开发包执行 npm.cmd run android:install。安装本机体验包：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\android.ps1 -Action Install -Variant release
```

连接多设备时加 -DeviceId <编号>。

## 提醒边界

精确提醒权限检查已加入源码：Android 12及以上通过本地原生模块检查 `canScheduleExactAlarms()`。缺少权限时取消本 App 的定时排程，显示暂停原因，并提供“设置精确提醒权限”按钮。已开启提醒时，从系统设置返回 App 会触发重新检查，数据可用且权限满足时重新排程。旧安装包缺少该模块时显示更新提示，不假定已授权；浏览器仍不发送通知。该原生变更需要后续更新安装包才能在手机生效，本次未生成 APK。

浏览器预览不发送系统提醒。原生通知需要用户授权；Android精准提醒还需要系统闹钟权限。当前预排未来7天内最多64个时段，设置页显示安排到何时；每天打开App自动续排，切换时区或修改系统时间后需打开更新。未承诺永久后台送达。

当前尚无连接设备，通知权限、系统送达、重启恢复及 SQLite 真机运行仍待验收；不能把计划计算测试当作系统送达测试。

## 使用模式

- 访客模式（非用户模式）：不需要账号，沿用现有本机数据库，原有数据继续可用。
- 用户模式：邮箱注册、邮件验证、密码登录、恢复会话和退出。用药数据由 Supabase PostgreSQL 保存，读取与保存必须联网；不会在失败时转存访客数据库，也不维护本地用药缓存。原生登录令牌存入 SecureStore，浏览器登录会话存于当前站点。
- 两种模式独立。登录不会自动上传访客数据，退出恢复原来的访客记录。各云账号由服务端身份和 RLS 隔离。
- 云端采用带版本的原子业务快照，保存必须收到服务端确认。并发修改拒绝覆盖；请求回执支持未知结果的重复提交。当前账号的云端删除不影响访客数据或其他账号，也不注销登录账号。
- 在“我的 → 管理账号与模式”切换；首次使用时也可从“登录用户模式”进入。

用户确认尚未创建 Supabase 云项目。本轮实现接入代码和数据库迁移，没有创建或部署真实云服务。未配置时账号入口明确显示“云端尚未配置”，访客业务正常。上线连接步骤见 [backend/CLOUD-SETUP.md](backend/CLOUD-SETUP.md)。

旧微信账号数据、OCR／模型整理和家人共享尚未连接。确认导入／去重业务内核已保留。本轮未增加找回密码、昵称修改或注销账号页面。

## 检查与共享规则

```powershell
npm.cmd run sync:business
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run doctor
npm.cmd run test:e2e
npx.cmd playwright test --config playwright.cloud.config.ts
```

共享源为原项目 cloudfunctions/api/domain.js 和 miniprogram/utils/locales.js；sync:business 同步其副本。业务规则在 src/domain/engine.js，云端提交在 src/domain/cloud.js。端到端测试使用隔离浏览器上下文及测试药名，不修改用户预览中的数据。云端界面测试启动独立的8083测试预览，模拟全部账号/API请求，不接触真实账号。

## 本机构建环境

JDK优先读取JAVA_HOME，再读未提交的 .android-env.json。当前为独立微软JDK17。专属构建目录 C:\md-bafdd06f 有项目归属标记；源码一直在 mobile。构建使用同一短物理目录，避免中文、260字符限制及映射盘跨根冲突。原生目录由 Expo prebuild 自动生成，不手改。

Kotlin in-process、4GB堆、2GB Metaspace、最多4个worker、单次Gradle进程。Metro从实际源码目录运行，IPv4优先，保留热更新。

## 依赖审计

本轮安装依赖后的 npm audit 报告30项告警（19 high、11 moderate），主要来自SDK依赖链。保留SDK兼容版本，未执行会改变SDK的强制修复；正式发布前仍需跟进。具体实测结果见 VALIDATION.md。
