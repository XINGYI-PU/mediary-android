<p align="center">
  <img src="docs/readme/wordmark.svg" width="266" alt="Mediary" />
</p>

<h3 align="center">Mediary · Android 应用</h3>

<p align="center">用访客模式在本机记录，或登录账号在线管理用药计划。</p>

<p align="center">
  <a href="#下载安装"><strong>下载安装</strong></a> · <a href="#使用指南">使用指南</a> · <a href="#开发环境">开发环境</a> · <a href="#后端部署">后端部署</a> · <a href="#微信访问">微信访问</a> · <a href="#许可">许可</a>
</p>

<p align="center">
  <a href="https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview"><img src="docs/readme/apk.svg" alt="APK · 0.3.0 preview" /></a>
  <a href="https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview"><img src="docs/readme/android.svg" alt="Android · 7.0+" /></a>
  <a href="LICENSE"><img src="docs/readme/access.svg" alt="License · MIT" /></a>
</p>

<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

**体验版可以公开下载。** 向他人分享时，请使用[公开下载页](https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview)。Android 客户端、账号服务和数据库部署模板均采用 [MIT 许可证](LICENSE) 开源。

## 下载安装

**[下载 Mediary 0.3.0 体验版 APK](https://github.com/XINGYI-PU/mediary-miniprogram/releases/download/android-v0.3.0-preview/Mediary-0.3.0-preview.apk)** · 65.3 MiB · [版本说明](https://github.com/XINGYI-PU/mediary-miniprogram/releases/tag/android-v0.3.0-preview) · [SHA-256 校验文件](https://github.com/XINGYI-PU/mediary-miniprogram/releases/download/android-v0.3.0-preview/SHA256SUMS.txt)

| 项目     | 详情                                                 |
| -------- | ---------------------------------------------------- |
| 系统     | Android 7.0（API 24）及以上，`arm64-v8a` 或 `x86_64` |
| 应用标识 | `com.medidiary.app` · versionCode 3                  |
| 构建     | 2026-10-30 · 开发证书 · APK 签名方案 v2              |

下载并校验 `.apk` 文件，再按 Android 提示安装。如果遇到签名冲突，请保留原应用，卸载可能丢失访客记录。[Android 原始发布包](https://github.com/XINGYI-PU/mediary-android/releases/tag/v0.3.0-preview)与公开下载的文件一致。当前源码包含该构建之后的修改。

<details>
<summary><strong>如何校验安装包？</strong></summary>

在下载目录中打开 PowerShell，运行以下命令。将结果与下方的 SHA-256 比对，忽略字母大小写。如果不一致，请勿安装。

```powershell
Get-FileHash .\Mediary-0.3.0-preview.apk -Algorithm SHA256
```

```text
2a77fa47b9807d62dc646d912ccab2572d20452fec970db5b58aa86d6eeb8876
```

</details>

## 使用指南

<details>
<summary><strong>按时段记录用药</strong></summary>

在「计划」中为同一时间添加多种药品，分别填写剂量。在「今日」确认服用或跳过，已记录的剂量会保留。按日期查看历史时，能看到当时的药名、剂量、备注和记录时间。

</details>

<details>
<summary><strong>选择访客模式或账号模式</strong></summary>

首次使用时请阅读隐私说明。访客模式无需注册，数据保存在本机 SQLite 中。账号模式使用邮箱登录，读写需要联网。登录不会上传或合并访客记录，退出后可继续查看本机数据。

</details>

<details>
<summary><strong>开启提醒与切换语言</strong></summary>

开启提醒前，请检查系统通知权限。Android 12 及以上版本还需检查精确闹钟权限。界面可跟随系统，也可选中文、英文或韩文。体验版的原生邮件回调和提醒送达仍需真机验证，请勿仅依赖应用提醒。

</details>

## 开发环境

安装 Node.js 和 npm 后，在仓库根目录运行以下命令。访客模式可在未配置云端服务时使用。

```sh
cd mobile
npm ci
npm run typecheck
npm run lint
npm test
```

在 `mobile/` 下运行 `npm run web` 可在 Windows 上预览。构建 Android 前，按[客户端说明](mobile/README.md)配置 JDK 和 Android SDK，并在本机准备符合 Gradle 配置的 `mobile/android/app/debug.keystore`。

<details>
<summary><strong>源码目录与共享文件</strong></summary>

| 路径                                                                              | 内容                                                          |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [mobile/](mobile/README.md)                                                       | Expo、React Native、TypeScript 客户端，含原生工程、资源和测试 |
| [mobile/modules/](mobile/modules/)                                                | Android 精确闹钟权限模块                                      |
| [mobile/backend/](mobile/backend/README.md)                                       | Supabase 开发环境和启动脚本                                   |
| [数据库迁移](mobile/backend/supabase/migrations/20261013000100_mediary_modes.sql) | PostgreSQL 表、行级访问策略和原子写入函数                     |
| [账号服务](deployment/account-service/README.md)                                  | Python 服务、测试、配置脚本和 systemd 服务文件                |
| [邮件模板](deployment/email-templates/README.md)                                  | 注册验证、找回密码和变更邮箱                                  |

`cloudfunctions/api/domain.js` 和 `miniprogram/utils/locales.js` 是供测试和手动同步使用的共享规则与翻译快照。

</details>

## 后端部署

按[云端接入说明](mobile/backend/CLOUD-SETUP.md)配置账号模式。参考[环境变量示例](mobile/.env.example)创建 `mobile/.env.local`，只填入客户端可公开的配置。服务器凭据单独保管。此仓库不含线上数据库、用户数据、签名密钥或本机环境文件。

在 Python 虚拟环境中，从仓库根目录运行以下命令。部署前核对数据库迁移记录，替换邮件模板中的 `api.example.com`，并按[账号服务说明](deployment/account-service/README.md)配置自己的发件地址和模板编号。

```sh
cd deployment/account-service
python -m pip install -r requirements.txt
python -m unittest test_app test_configure
```

## 微信访问

<p align="center">
  <a href="https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg"><img src="https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg" width="210" alt="Medic日记微信小程序码" /></a>
</p>

用微信「扫一扫」打开 **Medic日记**。在手机上浏览时，先[保存小程序码](https://raw.githubusercontent.com/XINGYI-PU/mediary-miniprogram/main/docs/miniprogram/wechat-code.jpg)，再打开微信「扫一扫」，从相册选取图片。

## 许可

Mediary Android 应用及后端采用 [MIT 许可证](LICENSE)。再分发时请保留版权声明和许可文本。[微信小程序](https://github.com/XINGYI-PU/mediary-miniprogram)采用 MIT 许可证。共享代码和 Expo 的许可分别见 [SHARED-LICENSE.txt](SHARED-LICENSE.txt) 和 [mobile/LICENSE](mobile/LICENSE)。第三方组件保留各自许可。
