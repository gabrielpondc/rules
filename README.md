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
> 已知天花板: 音质不能设置为超高；账户页套餐展示为 protobuf，无法改写成 Premium  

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
- `pam-view-service` 的套餐数据是 protobuf 二进制，无法改写成 Premium；只能丢弃(隐藏 Free)或保留(显示 Free)，二者只能选一。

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
