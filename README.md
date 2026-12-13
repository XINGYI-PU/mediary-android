# Mediary · Android 私有开发仓库

按时间安排用药计划，记录每次服用或跳过的情况，按日期回看历史。支持中文、English 和 한국어。

**[下载 Mediary 0.3.0 体验版 APK](https://github.com/XINGYI-PU/mediary-android/releases/download/v0.3.0-preview/Mediary-0.3.0-preview.apk)** · [版本说明与校验文件](https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview) · [微信扫码打开](#微信访问)

| 项目 | 详情 |
| --- | --- |
| Android | 7.0（API 24）及以上，arm64-v8a 或 x86_64 |
| 安装包 | 65.3 MiB（68,485,885 字节），构建于 2026-10-30 |
| 应用标识 | `com.medidiary.app` · versionCode 3 |
| 签名 | 开发证书，APK 签名方案 v2 |

## 私有源码与部署文件

本仓库仅对获授权成员开放。上方 APK 是 2026-10-30 的体验版，当前源码包含此后的修改。下载历史安装包请使用 [Release 附件](https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview)。

| 路径 | 内容 |
| --- | --- |
| [mobile/](mobile/README.md) | Expo、React Native 和 TypeScript 应用，含资源、自动化测试、构建脚本及 Android 原生工程 |
| [mobile/modules/](mobile/modules/) | 精确闹钟权限原生模块 |
| [mobile/backend/](mobile/backend/README.md) | Supabase 本地开发配置、启动脚本和[云端接入说明](mobile/backend/CLOUD-SETUP.md) |
| [数据库迁移](mobile/backend/supabase/migrations/20261013000100_mediary_modes.sql) | PostgreSQL 表、行级访问策略和原子写入函数 |
| [deployment/account-service/](deployment/account-service/README.md) | Python 账号服务、测试、配置生成脚本和 systemd 服务文件 |
| [deployment/email-templates/](deployment/email-templates/README.md) | 注册验证、找回密码和变更邮箱模板 |

### 开发与验证

在仓库根目录执行以下命令。访客模式可在未配置云端时使用。

```sh
cd mobile
npm ci
npm run typecheck
npm run lint
npm test
```

启用账号模式时，按 [环境变量示例](mobile/.env.example) 在本机创建 `mobile/.env.local`，仅填写客户端可公开的配置。服务器凭据须单独配置。仓库不含线上数据库、用户数据、签名密钥或本机环境文件。Android 构建前需在本机准备与 Gradle 配置匹配的开发签名文件 `mobile/android/app/debug.keystore`。

在 Python 虚拟环境中切换至 `deployment/account-service/`，运行 `python -m pip install -r requirements.txt` 和 `python -m unittest test_app`。部署前请核对已有数据库的迁移记录及邮件服务配置。

`cloudfunctions/api/domain.js` 和 `miniprogram/utils/locales.js` 是共享规则和翻译的快照，用于测试与手动同步。许可见 [SHARED-LICENSE.txt](SHARED-LICENSE.txt)。Expo 原始许可见 [mobile/LICENSE](mobile/LICENSE)。

## 安装与使用

1. 下载上方的 `.apk` 文件。GitHub 自动生成的 Source code 压缩包只含发布说明。
2. 核对文件的 SHA-256，打开 APK 并按 Android 提示安装。如果遇到签名冲突，请保留已有应用，直接卸载可能丢失访客记录。
3. 首次打开后阅读隐私说明。访客模式将记录保存在本机，账号模式需要联网。登录不会自动合并或上传访客数据。
4. 在「计划」中添加药品和时间，在「今日」记录服用或跳过。开启提醒前请检查系统通知和闹钟权限。

体验版使用开发签名，原生邮件回调与实际提醒送达仍待真机验证。请勿仅依赖应用提醒。

## 文件校验

```text
2a77fa47b9807d62dc646d912ccab2572d20452fec970db5b58aa86d6eeb8876  Mediary-0.3.0-preview.apk
```

在 Windows 下载目录中运行 `Get-FileHash .\Mediary-0.3.0-preview.apk -Algorithm SHA256`，与上方摘要比对。若不一致，请勿安装。

## 微信访问

用微信「扫一扫」扫描下方小程序码，打开 **Medic日记**。如果正在手机上浏览，可先[保存小程序码](https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg)，再从微信「扫一扫」的相册中选取图片。

<img src="https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg" alt="Medic日记微信小程序码" width="260" />

## 许可

[微信小程序源码](https://github.com/XINGYI-PU/mediary-miniprogram)采用 MIT 许可证。

**Mediary Android 应用闭源。** 未经授权请勿分发应用源码或服务器配置。小程序的 MIT 许可证不适用于整个 Android 应用。第三方组件及复用的开源代码保留各自许可。
