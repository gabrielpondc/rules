# 目录
- [起点](#起点)
- [Spotify](#spotify)
- [Spotify歌词翻译](#spotify歌词翻译)
- [哔哩哔哩](#哔哩哔哩)
- [贴吧](#贴吧)

**_点击下方各自链接,查看能去哪些广告_**

## 起点
> Loon和Surge均支持对tcp链接进行解密,可以完美去广告
> qx目前不支持对TCP链接进行MITM,需全程开启代理软件

qx去广告无效的解决办法:

目前只能删除起点app,重新下载安装使用

| 软件 | 链接 |
| :-----| :---- |
| Surge | https://raw.githubusercontent.com/gabrielpondc/rules/master/module/qidian.sgmodule |
| Loon | https://raw.githubusercontent.com/gabrielpondc/rules/master/plugin/qidian.plugin |
| qx | Rewrite:https://raw.githubusercontent.com/gabrielpondc/rules/master/module/qidian.conf |


## Spotify
> 需要系统版本>=iOS15  
> 功能: 去除播放广告、歌手/专辑列表正常展示、去除随机播放、解锁点播  
> 建议: 登录后重启app等待脚本生效  
> 已知天花板: 音质不能设置为超高  

> 重要: 若曲目全部置灰，先检查 **账号注册地与当前 IP 归属地是否一致**。  
> 这是服务端判定(弹"所在地与注册地不符"即为命中)，客户端脚本无法解决；  
> 处理方式: 让出口节点地区与账号注册地一致，或在弹窗内更新账号地区。

| 软件 | 链接 |
| :-----| :---- |
| Surge | https://raw.githubusercontent.com/gabrielpondc/rules/master/module/spotify.module |
| Loon | https://raw.githubusercontent.com/gabrielpondc/rules/master/plugin/spotify.plugin |
| qx | Rewrite:https://raw.githubusercontent.com/gabrielpondc/rules/master/module/spotify.conf |
| Shadowrocket | https://raw.githubusercontent.com/gabrielpondc/rules/master/module/spotify.stoverride |

### 更新记录

#### 2026.12.30（相对 2026.10.18 版）

改了什么：

| 变更 | 之前 | 现在 |
| :-----| :---- | :---- |
| 账号属性来源 | 只改 `bootstrap` / `customize` | 新增 `nebula/v1/configuration/attributes` 属性表改写（`spotify-nebula.js`） |
| ETag 处理 | 只对 `bootstrap` / `customize` 删 `If-None-Match` | 加上 `nebula`，否则返回 304(无响应体) 脚本无从改写 |
| 广告 pod | 只靠属性里的 `ads` 与首页推广位剔除 | 新增 `spotify-ad-empty.js`：清空 `/ad-logic/prefetch`、`/ads/v3/ads` 返回的广告 pod（`preroll`/`marquee`/`embedded-npv`/`embedded-playlist` 等 slot 全覆盖，按 slot 回空数组） |
| 账户页套餐行 | `URL-REGEX` 丢弃 `pam-view-service`（只能隐藏 Free） | 新增 `spotify-pam.js`：改写 `pam-view-service` 返回的 protobuf（`GetPremiumPlanRow` 套餐行 + `pam.v2 GetYourPremiumBadge` 徽章），直接显示 `Spotify Premium` |

为什么这么改（排查结论，基于 2026-12-30 抓包，Spotify 9.2.10.3040 / iOS 27.3.1）：

- 整个启动过程 0 次 `bootstrap/v1/bootstrap`、0 次 `user-customization-service/v1/customize`，`spotify-proto-ev3.js` 没有落点。
- 账号档位改由 `GET /nebula/v1/configuration/attributes` 下发：198 条属性，与 bootstrap 的 `accountAttributes` 是同一套 `AccountAttribute`(2=boolValue / 3=longValue / 4=stringValue)。免费档为 `catalogue=free`、`type=free`、`name="Spotify Free"`、`player-license=mft`、`on-demand=false`、`smart-shuffle=FORCED`、`streaming-rules="shuffle-mode"`。该请求带 `If-None-Match`、响应有 `ETag`，所以要一起删头。
- 广告走 JSON：`/ad-logic/v3/config`(slot 清单)、`/ad-logic/prefetch`(返回 `{"pod":{"stream":[...]}}`)、`/ads/v3/ads?slots=...`。2026-12-31 抓包里出现的 slot：`preroll`(18KB)、`marquee`、`embedded-npv`(27KB，正在播放页那张大卡)、`embedded-playlist`(23KB)。
- 账户页套餐数据来自 `pam-view-service`，都是小 protobuf：`GET /v1/GetPremiumPlanRow`(63 字节，3/18 号字段 `"Spotify Free"`、4 号 `#B3B3B3`、12 号 `{1:"查看可用套餐"}`、16 号 bool)、`POST /spotify.pam.v2.PamViewService/GetYourPremiumBadge`(25 字节，1 号 `"Spotify Free"`、2 号 1、3 号 `#B3B3B3`)。按 wire format 把字符串换成 `"Spotify Premium"` 即可，不用再 REJECT。

排查提示：如果抓包里 `device-capabilities` 的 `license` 还是 `mft`、`pam-view-service` 响应里还是 `"Spotify Free"`，说明这份抓包没经过规则引擎（例如手机 Wi-Fi 代理直接指到 Charles/Thor，MITM 看不到明文），先确认链路再怀疑规则。

#### 2026.10.18（相对 2025.06.27 版）

改了什么：

| 变更 | 之前 | 现在 |
| :-----| :---- | :---- |
| 设备档位 | 未处理 | 改写 `device-capabilities`：`license`/`effective_license` 由 `mft`(免费档) 改为 `premium` |
| 属性改写脚本 | `spotify-proto.js` | `spotify-proto-ev3.js`，补齐 `catalogue`/`type`/`on-demand`/`player-license` 等 premium 属性 |
| 回传阻断 | 无 | 新增 `gabo-receiver-service` 拦截 |
| 首页推广位 | 无 | 新增 `browsita`/`casita`/`scrollsita` 的 protobuf 推广字段剔除 |
| ETag 处理 | 只对 `customize` 删 `If-None-Match` | 加上 `bootstrap`，否则返回 304(无响应体) 脚本无从改写 |
| MITM 域名 | `*spclient.spotify.com` | `*-spclient.spotify.com`，匹配 `gue1-spclient` 等实际域名 |
| 账户页 | 显示真实 Free | 丢弃 protobuf 的 `pam-view-service`，不再展示 Free |

为什么这么改（排查结论）：

- 客户端的真实档位开关是 `device-capabilities`，不是 `bootstrap`。之前只改 bootstrap/customize，写入成功但播放行为不变。
- `bootstrap/v1/bootstrap` 只在**登出后重新登录**时才会请求，杀进程重开不会触发。所以改完脚本后要重新登录才会生效。
- `pam-view-service` 的套餐数据当时按 protobuf 二进制处理：只能丢弃(隐藏 Free)或保留(显示 Free)。2026.12.30 起改为直接改写响应体，见上。

依然解决不了的：

- **曲目全部置灰**：属服务端按「账号注册地 + IP 归属地」判定，与会员档位无关。客户端脚本改不了，需让出口地区与注册地一致。
- **音质设成超高**：服务端下发，改客户端会导致播放失败。


## Spotify歌词翻译
> https://raw.githubusercontent.com/gabrielpondc/rules/master/js/spotify-lyric.js


## 哔哩哔哩
> 需要系统版本>=iOS15

| 软件 | 链接 |
| :-----| :---- |
| Surge | https://raw.githubusercontent.com/gabrielpondc/rules/master/module/bilibili.sgmodule |
| Loon | https://raw.githubusercontent.com/gabrielpondc/rules/master/plugin/bilibili.plugin |
| qx | Filter:https://raw.githubusercontent.com/gabrielpondc/rules/master/rule/bilibili-ad-qx.list  <br> Rewrite:https://raw.githubusercontent.com/gabrielpondc/rules/master/module/bilibili-qx.conf |


## 贴吧
> 需要系统版本>=iOS15

| 软件 | 链接 |
| :-----| :---- |
| Surge | https://raw.githubusercontent.com/gabrielpondc/rules/master/module/tieba.sgmodule |
| Loon | https://raw.githubusercontent.com/gabrielpondc/rules/master/plugin/tieba.plugin |
| qx | Filter:https://raw.githubusercontent.com/gabrielpondc/rules/master/rule/tieba-ad-qx.list  <br> Rewrite:https://raw.githubusercontent.com/gabrielpondc/rules/master/module/tieba-qx.conf |
