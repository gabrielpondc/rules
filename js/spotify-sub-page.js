// 2026.12.31 subscription-view-service/v1/getpage：「我的套餐」页
// 免费档服务端返回 200 + grpc-status 0 + 空 body（合法的空 protobuf message），
// 客户端按空 page 渲染成“系统发生错误 / 快速刷新也许会解决问题”。
// 下面的 template 来自会员号(Family)抓包的同一次 getpage（解压后 869 字节，去掉私人内容后 567 字节）：
//   field 1 = 页面标题 "你的 Spotify Premium"
//   field 2 = { 1: 套餐卡(subscriptionCard:overview), 1: 福利概览卡(benefitsCard:list) }
// 已剔掉家庭共享成员名单(套餐卡 field 5)、Family 文案(field 4)与两个 CTA 按钮(目标子页同样是空的)。
// 只在响应为空时填；会员号有内容就原样放行。
(function () {
    var TEMPLATE_B64 = "ChbkvaDnmoQgU3BvdGlmeSBQcmVtaXVtEpwECpsBGpgBCpUBChwKBuWll+mkkBoSCgcjMDAwMDAwEgcjY2M4N2ZmEhkKDHNwb3RpZnktbG9nbxIJCgcjRDhBM0ZGGhwKD1Nwb3RpZnkgUHJlbWl1bRIJCgcjRDhBM0ZGOiASHuS9oOaYryBQcmVtaXVtIOWll+mkkOaIkOWRmOOAgqIGGXN1YnNjcmlwdGlvbkNhcmQ6b3ZlcnZpZXcK+wIKDOemj+WIqeamguiniBrqAhrnAgrQAgorChIKBUNIRUNLEgkKByMxRUQ3NjASFeaXoOW5v+WRiueVheWQrOmfs+S5kAoiChIKBUNIRUNLEgkKByMxRUQ3NjASDOS4i+i9veatjOabsgoxChIKBUNIRUNLEgkKByMxRUQ3NjASG+S7peS7u+S9lemhuuW6j+aSreaUvuatjOabsgolChIKBUNIRUNLEgkKByMxRUQ3NjASD+mrmOWTgei0qOmfs+mikQoxChIKBUNIRUNLEgkKByMxRUQ3NjASG+S4juWlveWPi+S4gOi1t+WunuaXtuiBhuWQrAooChIKBUNIRUNLEgkKByMxRUQ3NjASEueuoeeQhuWQrOatjOmYn+WIlwolChIKBUNIRUNLEgkKByMxRUQ3NjASD+WPr+maj+aXtuWPlua2iAofChIKBUNIRUNLEgkKByMxRUQ3NjASCeingueciyBNVqIGEWJlbmVmaXRzQ2FyZDpsaXN0";
    var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    function decode(s) {
        var out = new Uint8Array(Math.floor(s.length * 3 / 4) + 16);
        var acc = 0, bits = 0, pos = 0;
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === "=") break;
            var v = ALPHABET.indexOf(c);
            if (v < 0) continue;
            acc = ((acc << 6) | v) & 0xffffff;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out[pos++] = (acc >> bits) & 0xff;
            }
        }
        return out.subarray(0, pos);
    }

    function sizeOf(raw) {
        if (raw == null) return 0;
        if (typeof raw === "string") return raw.length;
        if (typeof raw.byteLength === "number") return raw.byteLength;
        if (typeof raw.length === "number") return raw.length;
        return 0;
    }

    var result = {};
    try {
        var status = Number($response.status || $response.statusCode);
        if (status !== 200) { $done({}); return; }
        var isQuanX = typeof $task !== "undefined";
        var raw = isQuanX ? $response.bodyBytes : $response.body;
        if (sizeOf(raw) > 0) { $done({}); return; }
        var tpl = decode(TEMPLATE_B64);
        console.log("[spotify-sub-page] empty page -> " + tpl.length + " bytes");
        result = isQuanX
            ? { bodyBytes: tpl.buffer.slice(tpl.byteOffset, tpl.byteOffset + tpl.byteLength) }
            : { body: tpl };
    } catch (e) {
        console.log("[spotify-sub-page] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
