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

> 想让 Spotify 单独走某个节点：编辑 Loon 插件文件，在 `[Rule]` 段里把  
> `# DOMAIN-SUFFIX,spotify.com,节点名` / `scdn.co` / `spotifycdn.com` 三行的 `#` 去掉，  
> `节点名` 换成 Loon 里已有的节点或策略组名字。插件规则排在订阅规则前面，能盖过主配置的  
> `DOMAIN-KEYWORD,spotify`；日志里的 `match rule:` 会显示命中的是这一条。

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
| 赞助歌单 | 原样下发（T-Mobile / Credit Karma 之类） | 新增 `spotify-promo.js`：把 `/sponsoredplaylist/v1/sponsored` 的 `sponsorships` 置空 |
| 免费档歌单推荐位 | 歌单页插一张 `Only available for Spotify Premium Subscribers` 卡 | 同上脚本：从 `/vanilla/v1/views/hub2/nft/recommendations-in-free-tier-playlist` 的 `body` 里剔掉含 premium 的卡 |
| 站内信内推弹窗 | `pendragon FetchMessageList` 下发 7 条 Premium 内推（下载 / 音质 / 订阅变更） | 新增 `spotify-pendragon.js`：按 wire format 丢掉含 `Premium`/`upsell`/`pdp:`/`download_button` 的 field 1 消息，连带 field 2 里同 key 的状态 |
| 正在播放页推广位 | `scrollsita` 的正则只认 `/scrollsita/v1/scroll/spotify/` 或 `?`，实际路径是 `/scrollsita/v1/scroll/spotify:track:xxx`，`spotify-feed-ad.js` 从未命中 | 分隔符放宽为 `[\/:?]`（`plugin` / `module` / `stoverride` 与脚本内的 path 判断一起改） |
| 「我的套餐」页 | 免费档 `subscription-view-service/v1/getpage` 返回 `200 + grpc-status:0` + 空 body（合法空 protobuf），客户端渲染成“系统发生错误” | 新增 `spotify-sub-page.js`：响应为空时填回会员号抓到的同一页（套餐卡 + 福利概览卡，已去掉家庭共享成员名单与 CTA 按钮） |

为什么这么改（排查结论，基于 2026-12-30 抓包，Spotify 9.2.10.3040 / iOS 27.3.1）：

- 整个启动过程 0 次 `bootstrap/v1/bootstrap`、0 次 `user-customization-service/v1/customize`，`spotify-proto-ev3.js` 没有落点。
- 账号档位改由 `GET /nebula/v1/configuration/attributes` 下发：198 条属性，与 bootstrap 的 `accountAttributes` 是同一套 `AccountAttribute`(2=boolValue / 3=longValue / 4=stringValue)。免费档为 `catalogue=free`、`type=free`、`name="Spotify Free"`、`player-license=mft`、`on-demand=false`、`smart-shuffle=FORCED`、`streaming-rules="shuffle-mode"`。该请求带 `If-None-Match`、响应有 `ETag`，所以要一起删头。
- 广告走 JSON：`/ad-logic/v3/config`(slot 清单)、`/ad-logic/prefetch`(返回 `{"pod":{"stream":[...]}}`)、`/ads/v3/ads?slots=...`。2026-12-31 抓包里出现的 slot：`preroll`(18KB)、`marquee`、`embedded-npv`(27KB，正在播放页那张大卡)、`embedded-playlist`(23KB)。
- 账户页套餐数据来自 `pam-view-service`，都是小 protobuf：`GET /v1/GetPremiumPlanRow`(63 字节，3/18 号字段 `"Spotify Free"`、4 号 `#B3B3B3`、12 号 `{1:"查看可用套餐"}`、16 号 bool)、`POST /spotify.pam.v2.PamViewService/GetYourPremiumBadge`(25 字节，1 号 `"Spotify Free"`、2 号 1、3 号 `#B3B3B3`)。按 wire format 把字符串换成 `"Spotify Premium"` 即可，不用再 REJECT。
- 除广告 pod 外还有三处推广位：`GET /sponsoredplaylist/v1/sponsored`(11 条赞助歌单，JSON)、`GET /vanilla/v1/views/hub2/nft/recommendations-in-free-tier-playlist`(6 张卡里 1 张只给 Premium 订阅者，JSON)、`POST /pendragon/.../ClientMessageService/FetchMessageList`(4433 字节 protobuf：field 1 = 7 条内推弹窗，field 2 = 51 条触发 key 的状态；内推那条里带 `Premium` 品牌名和 `upsell:streaming-quality:v1` / `pdp:ios_row_linkout:*` / `spotify:playlist:download_button` 这类 key)。
- 「我的套餐」页由 `POST /subscription-view-service/v1/getpage` 渲染（请求 body 是 protobuf `field 1 = "spotify:account-management:your-premium"`）：免费档服务端回 200 + `grpc-status: 0` + 0 字节（合法空 message），App 就报“系统发生错误”；会员号（Family 抓包）同一接口回 869 字节页面：`1` = 页面标题、`2` = `{1: 套餐卡(subscriptionCard:overview)}` + `{1: 福利概览卡(benefitsCard:list)}`，套餐卡里带家庭共享成员名单（`field 5`）和 CTA（`field 6`）。`spotify-sub-page.js` 只在响应为空时补上那份页面（567 字节，名单和 CTA 已剔除），会员号有内容就原样放行。
- 会员号的 `pam-view-service` 可作对照：`GetYourPremiumBadge` 回 19 字节 `{1:"Family", 2:2, 3:"#D8A3FF"}`（免费档是 `{1:"Spotify Free", 2:1, 3:"#B3B3B3"}`），`GetPremiumPlanRow` 回 `{3:"Premium Family", 4:"#D8A3FF", 16:2, 18:"Family"}`（免费档 `{3:"Spotify Free", 4:"#B3B3B3", 16:1, 18:"Spotify Free"}`）；`referrals` 对免费档是 503 `Sender is not eligible`，会员号是 200。

排查提示：如果抓包里 `device-capabilities` 的 `license` 还是 `mft`、`pam-view-service` 响应里还是 `"Spotify Free"`，说明这份抓包没经过规则引擎（例如手机 Wi-Fi 代理直接指到 Charles/Thor，MITM 看不到明文），先确认链路再怀疑规则。

Loon 调试级别日志（`[Debug]`）里带 `[JS Console]` 行，可以直接确认脚本有没有落点：`spotify-ad` 会打 `[spotify-ad] cleared stream`、`spotify-pam` 打 `[spotify-pam] 25 -> 28 bytes`、`spotify-nebula` 打 `[spotify-nebula] 7710 -> 7447 bytes`。若某个接口只有 `Request ended before remote selected` 而没有 `match http-response script:xxx`，就是正则没匹配上。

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
