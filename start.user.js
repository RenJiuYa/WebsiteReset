// ==UserScript==
// @name          网页大修-总入口
// @namespace     RenJiuYa
// @version       1.2.8
// @description   统一管理各网站样式（CSS/JS）的启用与加载
// @author        RenJiuYa
//
// @match         *://*/*
//
// @run-at        document-start
//
// @grant         GM_xmlhttpRequest
// @grant         GM_getValue
// @grant         GM_setValue
// @grant         GM_registerMenuCommand
//
// @inject-into   content
//
// @updateURL     https://raw.githubusercontent.com/RenJiuYa/WebsiteReset/main/start.user.js
// @downloadURL   https://raw.githubusercontent.com/RenJiuYa/WebsiteReset/main/start.user.js
//
// @connect       127.0.0.1
// @connect       raw.githubusercontent.com
// @connect       gh-proxy.com
// @connect       ghfast.top
// @connect       fastly.jsdelivr.net
// @connect       gcore.jsdelivr.net
// @connect       cdn.jsdelivr.net
// ==/UserScript==

// ============================================================
// 总入口说明（本项目唯一入口，直接装在暴力猴里）
// 1. 本文件在仓库根目录；各网站的样式模块放在 Web/<网站>/ 下。
// 2. 站点管理（哪些网站、哪些地址加载哪些入口）在 Web/sites.js，运行时读取：
//    改完 sites.js 只需刷新页面即生效，不用改本文件、也不用在暴力猴里更新脚本。
// 3. @match 故意写成全站通配（*://*/*）：插件头部的匹配范围在注入前就定死了，
//    脚本运行时无法动态扩大，所以"真正生效范围"交给 sites.js 里的 rules（match）判断。
//    新增网站：建好 Web/<网站>/ 文件夹 → 在 sites.js 里加一条即可。
//    站点的 CSS 是合并产物：_Entry.less 把本站各模块 @import 在一起 → 只产出 _Entry.css。
// 4. 永久停用某网站：把 sites.js 里该站点的 enabled 改成 false。
// 5. 「CSS 做不到的」规则（文本匹配、按计算样式匹配、向上隐藏等）写在根目录 ublock.user.txt，
//    用 uBlock Origin 的自定义过滤列表语法，由 uBO 执行，本脚本不参与。
//    工具类放在 utils/ 下，自动加载（写法见下面 UTILS，用法见第 9 条）。
// 6. 性能：CSS/JS/配置都"缓存优先，后台更新" —— 页面一打开先用上次下载的内容注入（秒开、不闪），
//    同时后台去拉最新：CSS 变了就地热替换（当次就能看到），站点 JS 与 sites.js 变了只提示，
//    下次刷新生效。网络层：多个镜像并发竞速（谁先回用谁）+ 单请求 2 秒超时 + 快速重试，
//    某个源被墙也不会整页白屏。
// 7. 运行时临时退出：暴力猴菜单点「临时退出脚本」，样式立刻移除，方便和原网站对比；
//    该选择会被记住（刷新页面依然生效），直到点「重新启用脚本」。
//    注意：已执行过的 JS 模块无法撤销，需刷新页面才会失效。
// 8. 需要注入 shadow DOM（只支持 open）的样式：在 .less/.css 里用注释标记
//    /* @shadow(.宿主选择器) */  ...  /* @shadow-end */
//    多层用嵌套（内层在「外层 shadow root 内部」找宿主），或用语法糖 >> 分隔路径。
// 9. 工具类：utils/click.js —— 模拟鼠标点击（不用再靠 uBO 的 ##+js(trusted-click-element…)）
//    click(选择器, 延迟秒, 次数, 间隔秒)，例如 click('.xxx', 1, 3, 2)
//    utils/disableShortcut.js —— 让某个快捷键在页面上失效
//    disableShortcut('Ctrl Alt G')，返回值是恢复函数；默认跳过输入框、Shift 忽略
// 10. 关于页面 CSP（为什么头部写了 @inject-into content）：
//    本脚本有两处必须"执行下载来的代码"——utils/ 与站点的 .js 模块（用 Function 构造器）。
//    如果脚本运行在"页面世界"，页面自己的 CSP（如 X/Twitter 这类严格站点）会禁止
//    Function()/eval，控制台报 "call to Function() blocked by CSP"，整个脚本就不生效了。
//    @inject-into content 强制在扩展沙箱里执行，页面 CSP 管不到这些调用。
//    另外 sites.js 的解析已改成纯数据解析（不依赖 eval），属于双保险：
//    即使某次仍落在页面世界，样式也照样能加载。
// 11. 文件来源：自动判断，不需要手动开关
//     ① 本地 live-server（http://127.0.0.1:5500，= 仓库根目录）开着就用它：
//        改完 .less 存盘（Easy LESS 自动编译）→ 刷新页面即生效，不用 push、不用发版
//     ② 本地取不到（没开 / 端口被占 / 该文件本地没有）→ 自动回落到线上，不会整站没样式
//     线上分三层：
//       · utils/（脚本基础设施）：tag 快照，内容不可变 → 长期缓存、不带时间戳
//       · Web/sites.js 与各站点 .css / .js：只放"真·实时"的源（raw + gh-proxy + ghfast）并发竞速
//         → push 完刷新页面就是最新的，不必发版；单个源被墙也不会白屏
//       · jsDelivr 只作最后兜底：它对 @main 有约 12 小时缓存（?t= 无效），拿到的是旧内容
//         → 不写缓存、不热替换，避免把新样式顶回旧版
//     想验证"线上版本是否生效"：把 Live Server 关掉，刷新页面即可。
//     （Web/sites.js 只放站点信息：哪些网站、哪些入口，不掺别的）
// ============================================================

(function () {
  'use strict';

  // 你写的 CSS 是否自动补 !important（省得每条声明都手写）
  // 注意：@keyframes / @font-face 这类"描述符块"和 CSS 变量（--x）会自动跳过
  const FORCE_IMPORTANT = true;

  // ============ 数据来源（自动判断，不用手动切换） ============
  // ① 本地 live-server（开发用）：开着就用它 —— 改完存盘刷新即生效，不用 push、不用发版
  // ② 本地取不到（没开 / 端口不是 5500 / 该文件本地没有）→ 自动回落到 GitHub 实时源
  //    → 两种情况都不会整站没样式；想验证线上效果，关掉 Live Server 刷新即可
  const LOCAL_BASE = 'http://127.0.0.1:5500'; // 本地 live-server 根目录（=仓库根目录）

  // ① 版本化源（tag 快照，内容永不变化）—— 只给 utils/ 这类"脚本基础设施"用。
  //    改动本文件或 utils/ 时：升 @version → 把这里换成同名 tag → 打 tag 并推送。
  const REMOTE_BASE = 'https://cdn.jsdelivr.net/gh/RenJiuYa/WebsiteReset@v1.2.8';

  // ② 实时镜像组（main 分支）—— Web/sites.js 与 Web/<站点>/ 下的 .css / .js 都从这里取。
  //    push 到 main 之后刷新页面就是最新的，不需要升版本、不需要打 tag。
  //    ★ 这里只放"真·实时"的源（实测：带 ?t= 就能拿到刚 push 的内容）：
  //      · raw.githubusercontent.com —— 边缘缓存约 5 分钟，带 ?t= 立即最新
  //      · gh-proxy.com / ghfast.top —— GitHub 加速代理，不缓存分支内容
  //    请求时并发竞速，谁先回用谁；某个源被墙/超时，只要还有一个通就照样能拿到，不会白屏。
  //    第一个成功的源会被记住（PREFERRED_BASE），本次会话后续文件只走它。
  const LIVE_BASES = [
    'https://raw.githubusercontent.com/RenJiuYa/WebsiteReset/main',
    'https://gh-proxy.com/https://raw.githubusercontent.com/RenJiuYa/WebsiteReset/main',
    'https://ghfast.top/https://raw.githubusercontent.com/RenJiuYa/WebsiteReset/main',
  ];

  // ③ 兜底源（内容可能滞后）—— jsDelivr 对 @main 分支路径有约 12 小时缓存，
  //    而且 ?t= 查询参数**不会**刷新它（实测：push 后带时间戳请求，拿回来的仍是旧文件）。
  //    所以它们只在上面"真实时源"全部取不到时才用，并且：
  //      · 不覆盖本地已有缓存（避免把刚拿到的新内容顶回旧版）
  //      · 不写入模块缓存、不做热替换（宁可保持现状，也不闪回旧样式）
  const STALE_BASES = [
    'https://gcore.jsdelivr.net/gh/RenJiuYa/WebsiteReset@main',
    'https://fastly.jsdelivr.net/gh/RenJiuYa/WebsiteReset@main',
    'https://cdn.jsdelivr.net/gh/RenJiuYa/WebsiteReset@main',
  ];

  // 代码源（utils/** 这类脚本基础设施）：本地优先，取不到回落到 tag 快照
  //（tag 内容不可变，可以长期缓存、不带时间戳）
  const CODE_BASES = [LOCAL_BASE, REMOTE_BASE];

  // 数据源（Web/sites.js 与各站点 .css / .js）：
  //   本地 live-server 优先（并发竞速时本地毫秒级必赢），
  //   本地没开/取不到就自动回落到实时源 → 任何情况下都不会整站没样式
  const DATA_BASES = [LOCAL_BASE].concat(LIVE_BASES);

  // 实时源是否强制绕过 CDN 缓存（请求 URL 上带 ?t= 时间戳）
  //   true  = 改完 push 就能看到（推荐）
  //   false = 吃 CDN 缓存（省流量，但可能滞后几分钟 ~ 12 小时）
  const FRESH_DATA = true;

  const SITES_FILE = 'Web/sites.js'; // 站点管理表的位置（相对仓库根目录）

  // ============ 站点管理（外部文件 Web/sites.js，运行时读取） ============
  // 好处：改站点、改文件清单只需刷新页面，不必修改本文件、也不必在暴力猴里更新脚本
  const SITES_CACHE = 'sitesCache'; // 站点配置缓存（页面一打开先用它，后台再检查更新）

  // ============ 内容缓存（本地优先，后台更新） ============
  // 页面一打开就先用上次下载的内容注入（≈0 延迟、不闪），同时后台去拉最新：
  //   · CSS 有变化 → 就地热替换 <style> 的内容（同一次加载里就能看到新样式）
  //   · 站点 JS 有变化 → 只更新缓存，下次刷新生效（同一个模块重复执行可能有副作用，不做热替换）
  // 存储键 = 文件完整地址 → 本地 / 实时源 / tag 三套源各自独立，不会串味
  const MOD_CACHE = 'modCache:';

  // 单次请求超时（毫秒）：任意镜像不通时尽快失败，交给竞速/重试，不会长时间卡住页面
  const FETCH_TIMEOUT = 2000;
  // 网络类失败（超时/连不上）的快速重试次数；HTTP 4xx/5xx 不重试（404 = 文件确实不存在）
  const FETCH_RETRY = 1;

  // ============ 工具类（utils/ 下的文件，自动加载） ============
  // 这些文件在站点 JS 之前执行，执行完会把函数挂到全局，
  // 所以 Web/ 下的 .js 里可以直接调用，不需要任何声明。
  // 新增工具类：在 utils/ 下建文件 → 把路径加到下面这一行
  const UTILS = ['utils/click.js', 'utils/disableShortcut.js'];

  // 当前命中的站点、该站点的仓库内相对目录、本次要加载的模块（由 boot() 赋值）
  let SITE = null;
  let SITE_DIR = '';
  // 本次会话"最快/可用"的镜像：第一个成功的**实时**源；后续文件只走它，它失效了才重新竞速
  let PREFERRED_BASE = '';
  let SITE_CSS = []; // 命中规则里收集到的 CSS 入口名
  let SITE_JS = [];  // 命中规则里收集到的 JS 入口名

  // 去网络取配置：多镜像竞速（见 fetchData）
  async function loadSitesSource() {
    const cached = GM_getValue(SITES_CACHE, '');
    if (cached) {
      refreshSitesInBackground(cached);
      return cached;
    }
    try {
      const got = await fetchData(SITES_FILE);
      return got.text;
    } catch (err) {
      console.error(
        '[网页大修] 读取站点配置失败，本次不加载样式: ' + err.message +
          '（已尝试本地 live-server 与线上实时源：检查代理/网络，或本地 5500 端口是否被占用）'
      );
      return '';
    }
  }

  // 后台检查配置更新：内容变了就写缓存并提示刷新
  //（配置决定"加载哪些入口"，重新解析会重跑站点 JS，所以不做热替换）
  function refreshSitesInBackground(cached) {
    fetchData(SITES_FILE)
      .then((got) => {
        if (got.stale) return; // 兜底源可能滞后，不拿它更新配置
        if (!got.text || got.text === cached) return;
        GM_setValue(SITES_CACHE, got.text);
        console.log('[网页大修] 站点配置已更新，刷新页面后生效');
      })
      .catch((err) => {
        // 后台检查失败不影响本次加载（也可能只是离线）
      });
  }

  // 取一份数据文件（相对仓库根目录的路径）
  //  · 先并发竞速：本地 live-server + GitHub 实时源（本地通常毫秒级先到 = 相当于"本地优先"）
  //  · 记住上次成功的源（PREFERRED_BASE）→ 后续文件只走它；它失败就清空记忆重新竞速
  //  · 这批全部取不到时才用 jsDelivr 兜底（内容可能滞后 → stale=true，由上层决定怎么用）
  // 返回 Promise<{ text, stale }>
  function fetchData(relPath) {
    if (PREFERRED_BASE) {
      return gmFetch(PREFERRED_BASE + '/' + relPath, true)
        .then((text) => ({ text: text, stale: false }))
        .catch(function () {
          PREFERRED_BASE = '';
          return fetchData(relPath);
        });
    }

    return raceData(relPath, DATA_BASES, false).catch(function (err) {
      // 404 = 这个文件确实不存在，换兜底源也没意义，直接往上抛
      if (err && err.status === 404) throw err;
      return raceData(relPath, STALE_BASES, true);
    });
  }

  // 多镜像竞速：并发请求同一份文件，第一个成功的结果生效（其余失败/慢的忽略）
  // 全部失败时抛第一个错误（带 status，404 仍会被上层当作"没有这个文件"）
  // stale=true 表示这批是兜底源（内容可能滞后）
  function raceData(relPath, bases, stale) {
    return new Promise(function (resolve, reject) {
      let pending = bases.length;
      let firstErr = null;

      bases.forEach(function (base) {
        gmFetch(base + '/' + relPath, true)
          .then(function (text) {
            if (stale) {
              // 兜底源不写进 PREFERRED_BASE：下次仍然先试真实时源，避免一次抖动把整个会话锁在旧内容上
              console.warn('[网页大修] 实时源都取不到，临时用兜底源（内容可能滞后）: ' + base);
            } else if (!PREFERRED_BASE) {
              PREFERRED_BASE = base;
              console.log('[网页大修] 数据源选用: ' + base);
            }
            resolve({ text: text, stale: !!stale });
          })
          .catch(function (err) {
            if (!firstErr) firstErr = err;
            pending--;
            if (pending === 0) reject(firstErr || new Error('所有镜像都取不到: ' + relPath));
          });
      });
    });
  }

  // sites.js 的内容形如：const SITES = { '网站名': { ... } };
  //
  // 这里刻意不用 new Function/eval 解析：页面自己的 CSP（如 X/Twitter）会禁止它，
  // 报 "call to Function() blocked by CSP"，然后整个脚本（CSS+JS）都不加载。
  // 改成"当纯数据解析"，两种写法都支持：
  //   1. 严格 JSON（推荐）：键和字符串都用双引号 → 直接 JSON.parse
  //   2. 现在的 JS 风格：不带引号的键、单引号字符串、整行注释、尾逗号 → 走宽松模式转换后再 JSON.parse
  function parseSites(src) {
    // 从 "SITES" 之后找第一个 { ：避免文件头部注释里出现花括号时抓错位置
    const anchor = src.indexOf('SITES');
    const start = src.indexOf('{', anchor === -1 ? 0 : anchor);
    const end = src.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('没找到配置对象 { ... }');
    const body = src.slice(start, end + 1);

    try {
      return JSON.parse(body);
    } catch (strictErr) {
      try {
        const sites = JSON.parse(looseToJson(body));
        // 宽松模式（单引号/裸键名）是常态，静默解析成功即可，控制台保持干净
        return sites;
      } catch (looseErr) {
        throw new Error(looseErr.message + '（严格模式: ' + strictErr.message + '）');
      }
    }
  }

  // 宽松模式：把"JS 风格的配置"最小化地转成 JSON
  //  · 逐字符扫描，字符串和注释先单独处理（所以字符串里的 // 和 , 不会被误伤）
  //  · 单引号字符串 → 双引号；整行/块注释 → 删掉；{ 或 , 后面的裸键名 → 加引号；尾逗号 → 删掉
  function looseToJson(text) {
    const fixKeys = (s) =>
      s.replace(/([{,]\s*)([A-Za-z_$][\w$-]*)\s*:/g, '$1"$2":') // 裸键名 → "键名"
       .replace(/,(\s*[}\]])/g, '$1');                          // 尾逗号
    let out = '';
    let buf = ''; // 字符串之外的部分（只有这部分做上面的转换）
    const flush = () => {
      out += fixKeys(buf);
      buf = '';
    };
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      // 字符串：原样取出，只把单引号统一成双引号
      if (ch === "'" || ch === '"') {
        const quote = ch;
        let j = i + 1;
        let val = '';
        while (j < text.length) {
          const c = text[j];
          if (c === '\\') {
            val += c + (text[j + 1] || '');
            j += 2;
            continue;
          }
          if (c === quote) break;
          val += c;
          j++;
        }
        if (quote === "'") val = val.replace(/\\'/g, "'").replace(/"/g, '\\"');
        flush();
        out += '"' + val + '"';
        i = j + 1;
        continue;
      }
      // 注释：整行/行尾 // 与 /* */ 都丢掉
      if (ch === '/' && text[i + 1] === '/') {
        while (i < text.length && text[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && text[i + 1] === '*') {
        const stop = text.indexOf('*/', i + 2);
        i = stop === -1 ? text.length : stop + 2;
        continue;
      }
      buf += ch;
      i++;
    }
    flush();
    return out;
  }

  // 解析配置（失败时给出定位信息；不记录任何"失败状态"，下次刷新会重新尝试）
  function parseSitesSafe(src, from) {
    try {
      const sites = parseSites(src);
      if (!sites || typeof sites !== 'object') throw new Error('解析结果不是对象');
      return sites;
    } catch (err) {
      console.error('[网页大修] 站点配置解析失败（' + from + '）: ' + err.message);
      console.error(
        '[网页大修] 诊断: 页面=' + location.href +
          ' ; 执行世界=' + (typeof unsafeWindow === 'undefined' ? '页面世界（页面 CSP 会限制 eval）' : '沙箱/隔离世界（正常）') +
          ' ; 页面 CSP=' + (document.querySelector('meta[http-equiv="Content-Security-Policy"]') ? '有 meta CSP' : '无 meta CSP')
      );
      return null;
    }
  }

  // 被页面 CSP 拦下 eval 时，给一句能看懂的提示
  function hintCSP(err) {
    const msg = String((err && err.message) || err || '');
    return /blocked by CSP|unsafe-eval/i.test(msg)
      ? '（被页面 CSP 拦下 Function()/eval：说明本脚本这次跑在页面世界，检查脚本头部的 @inject-into content 是否生效）'
      : '';
  }

  // 匹配当前站点：返回 { site, css: [...], js: [...] }（未命中返回 null）
  // sites.js 里每个站点用 rules 声明"哪些地址加载哪些入口"，
  // 按声明顺序匹配，命中的规则全部生效（后面的覆盖前面的），同名只收集一次。
  function matchSite(sites) {
    const host = location.hostname.toLowerCase();
    const path = location.pathname;

    for (const site of Object.values(sites)) {
      if (!site || site.enabled === false) continue;
      if (!site.dir || !Array.isArray(site.rules)) continue;

      const css = [];
      const js = [];
      let hit = false;
      for (const rule of site.rules) {
        if (!rule || rule.enabled === false) continue;
        if (!matchRule(rule.match, host, path)) continue;
        hit = true;
        pushNames(css, rule.css);
        pushNames(js, rule.js);
      }
      if (hit) return { site: site, css: css, js: js };
    }
    return null;
  }

  // 收集模块名：允许写一个名字或写数组；去重并保持顺序
  function pushNames(list, value) {
    const names = value == null ? [] : Array.isArray(value) ? value : [value];
    for (const name of names) {
      if (typeof name !== 'string') continue;
      const n = name.trim();
      if (n && list.indexOf(n) === -1) list.push(n);
    }
  }

  // 规则是否命中。match 的写法见 Web/sites.js 顶部说明
  function matchRule(match, host, path) {
    if (match == null) return true;
    const list = Array.isArray(match) ? match : [match];
    if (!list.length) return true;
    for (const item of list) {
      if (matchOne(String(item), host, path)) return true;
    }
    return false;
  }

  // 单条模式：'域名' 或 '域名/路径'（也允许只写 /路径，此时不限域名）
  function matchOne(pattern, host, path) {
    const s = pattern.trim();
    if (!s) return true;
    const cut = s.indexOf('/');
    const hostPat = (cut === -1 ? s : s.slice(0, cut)).toLowerCase();
    const pathPat = cut === -1 ? '' : s.slice(cut);
    if (!hostMatch(hostPat, host)) return false;
    if (!pathPat) return true; // 只写域名：任意路径
    return globMatch(pathPat, path);
  }

  // 域名匹配：不带 * 时按"该域名及其子域"处理；带 * 时按通配
  function hostMatch(hostPat, host) {
    if (!hostPat) return true;
    if (hostPat.indexOf('*') !== -1) return globMatch(hostPat, host);
    return host === hostPat || host.endsWith('.' + hostPat);
  }

  // * 通配（匹配任意字符，可含 /）；没有 * 时就是精确相等
  function globMatch(pattern, text) {
    if (pattern.indexOf('*') === -1) return pattern === text;
    const parts = pattern.split('*').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return new RegExp('^' + parts.join('[\\s\\S]*') + '$').test(text);
  }

  // 解析站点配置，并加载命中的网站样式
  async function boot() {
    const src = await loadSitesSource();
    if (!src) return;

    let sites = parseSitesSafe(src, '最新配置');
    let fromCache = false;
    if (!sites) {
      // 兜底：最新配置解析不了时，用上次"解析成功"过的缓存再试一次（配置被改坏的场景）
      const cached = GM_getValue(SITES_CACHE, '');
      if (cached && cached !== src) {
        sites = parseSitesSafe(cached, '缓存配置');
        fromCache = !!sites;
      }
    }
    if (!sites) return;
    if (!fromCache) GM_setValue(SITES_CACHE, src); // 只缓存能解析成功的配置，失败不会顶掉上一份好的

    const matched = matchSite(sites);
    if (!matched) return; // 未登记的网站（或没有规则命中）：什么都不做
    SITE = matched.site;
    SITE_CSS = matched.css;
    SITE_JS = matched.js;

    SITE_DIR = SITE.dir;
    // 工具类先启动（与样式并行），但不阻塞样式；
    // 站点 JS 之前再等它执行完（站点 JS 里可能直接调用工具类暴露的函数）
    const utilsPromise = loadUtils();
    const cssCount = await loadAllCSS();
    await utilsPromise;
    const jsCount = await loadAllJS();
    if (cssCount + jsCount === 0) {
      console.warn('[网页大修] 没有找到任何模块文件，请检查 sites.js 里的 dir 与 rules 里的 css/js: ' + SITE_DIR);
    }
  }

  // 重新加载样式：已命中站点只重拉 CSS，否则重新走一遍完整流程
  function reloadStyles() {
    return SITE ? loadAllCSS() : boot();
  }

  // ============ 工具函数 ============
  // 加时间戳绕过缓存
  //   本地 live-server：每次都要拿最新（否则可能读到旧文件）
  //   fresh         ：实时源（Web/ 下的配置、样式、站点 JS）也要绕，否则拿到的是 CDN 缓存
  //   都不是（tag 上的 utils/）：tag 内容不可变，交给 CDN 长期缓存，省流量
  function withCacheBust(url, fresh) {
    const needBust = fresh || url.indexOf(LOCAL_BASE) === 0;
    if (!needBust) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now();
  }

  // 用 Promise 包装 GM_xmlhttpRequest，方便 async/await
  // fresh=true 表示这份文件要求"实时"（会加时间戳绕过 CDN 缓存）
  // 超时 FETCH_TIMEOUT 毫秒；网络类失败（超时/连不上）自动快速重试 FETCH_RETRY 次；
  // HTTP 4xx/5xx 不重试（404 表示"确实没有这个文件"，重试没意义）
  // reject 出的 Error 上带 status（404 = 文件不存在，用于跳过没有该扩展名的模块）
  function gmFetch(url, fresh, retryLeft) {
    const left = retryLeft == null ? FETCH_RETRY : retryLeft;
    return new Promise((resolve, reject) => {
      const bail = (err) => {
        if (err.status || left <= 0) {
          reject(err);
          return;
        }
        setTimeout(() => {
          gmFetch(url, fresh, left - 1).then(resolve, reject);
        }, 250);
      };

      GM_xmlhttpRequest({
        method: 'GET',
        url: withCacheBust(url, fresh),
        timeout: FETCH_TIMEOUT,
        onload: (res) => {
          if (res.status === 200) {
            resolve(res.responseText);
            return;
          }
          const err = new Error('HTTP ' + res.status + ': ' + url);
          err.status = res.status;
          bail(err);
        },
        onerror: () => bail(new Error('网络错误: ' + url)),
        ontimeout: () => bail(new Error('超时(' + FETCH_TIMEOUT + 'ms): ' + url)),
      });
    });
  }

  // 内容缓存读写（浏览器可能禁用存储，失败不影响主流程）
  function cacheGet(url) {
    try {
      return GM_getValue(MOD_CACHE + url, '');
    } catch (err) {
      return '';
    }
  }

  function cacheSet(url, text) {
    try {
      GM_setValue(MOD_CACHE + url, text);
    } catch (err) {
      /* 忽略 */
    }
  }

  function head() {
    return document.head || document.documentElement;
  }

  // ============ 加载 CSS ============
  // sites.js 里只写模块名，这里自动去找同名的 .css（不存在就跳过）。
  // 两阶段：
  //   ① 先用本地缓存立即注入（同步读存储，没有网络等待 → 页面一打开就有样式）
  //   ② 后台拉最新，内容变了就地热替换 <style> 的 textContent（不删元素 → 不闪烁）
  async function loadAllCSS() {
    const files = SITE_CSS.map((name) => name + '.css');
    const rels = files.map((file) => SITE_DIR + '/' + file); // 仓库内相对路径（也是缓存键）
    const texts = Object.create(null); // 相对路径 → CSS 文本

    // ① 缓存阶段：能读到就用（不产生任何 await 间隙）
    let hasCache = false;
    rels.forEach((rel) => {
      const cached = cacheGet(rel);
      if (cached) {
        texts[rel] = cached;
        hasCache = true;
      }
    });
    if (hasCache) applyCssTexts(files, rels, texts, false);

    // ② 更新阶段：拉最新内容（多镜像竞速），成功就写缓存
    const results = await Promise.allSettled(rels.map((rel) => fetchData(rel)));
    let allOk = true;
    results.forEach((r, i) => {
      const rel = rels[i];
      if (r.status === 'rejected') {
        // 404 = 这个模块没有 css，属于正常情况，跳过
        if (!r.reason || r.reason.status !== 404) {
          console.error('[CSS] 加载失败: ' + files[i], r.reason);
          allOk = false;
        }
        return; // 拉不到就继续用缓存里的旧内容（不会变空）
      }
      const got = r.value;
      if (got.stale) {
        // 兜底源（jsDelivr）可能滞后：只在完全没有缓存时才用它；
        // 不覆盖已有内容、不写缓存、也不热替换（否则会把刚生效的新样式顶回旧版）
        if (texts[rel] == null) texts[rel] = got.text;
        allOk = false;
        return;
      }
      if (texts[rel] !== got.text) {
        texts[rel] = got.text;
        cacheSet(rel, got.text);
      }
    });

    // 有变化（或首次加载）→ 再应用一次：就地更新，元素不重建
    return applyCssTexts(files, rels, texts, allOk);
  }

  // 把一批 CSS 文本应用到 <style data-module-css>（幂等：已存在的元素只更新 textContent）
  // prune = 本次 CSS 全部加载成功时才清理"已经删掉的标记块"
  function applyCssTexts(files, rels, texts, prune) {
    let loaded = 0;
    const shadowDefs = [];

    files.forEach((file, i) => {
      const raw = texts[rels[i]];
      if (raw == null) return;

      // 自动补 !important → 摘出 /* @shadow(...) */ 块
      let css = forceImportant(raw);
      try {
        const split = splitShadowBlocks(css);
        css = split.plain;
        for (const b of split.blocks) {
          if (!b.css) continue; // 只有嵌套、自身没有 CSS 的外壳块：跳过（不用生成空样式表）
          const pathKey = b.path.join(' ' + SHADOW_SEP + ' ');
          const dup = shadowDefs.filter((x) => x.pathKey === pathKey).length;
          shadowDefs.push({ key: file + ' | ' + pathKey + '#' + dup, pathKey: pathKey, path: b.path, css: b.css });
        }
      } catch (err) {
        console.error('[shadow] ' + file + ' 的标记解析失败，本次不处理 shadow 块：' + err.message);
      }

      let style = document.querySelector('style[data-module-css="' + file + '"]');
      if (!style) {
        style = document.createElement('style');
        style.setAttribute('data-module-css', file);
        style.textContent = css; // 先填内容再插入 → 不会出现空白样式的瞬间
        head().appendChild(style);
      } else if (style.textContent !== css) {
        style.textContent = css; // 热替换：只换内容，元素不动
      }
      loaded++;
    });

    applyShadowBlocks(shadowDefs, !!prune);
    return loaded;
  }

  // ============ 加载工具类 ============
  // 在站点 JS 模块之前执行；工具类自己会把函数挂到全局（如 globalThis.hasText）
  // 缓存优先 + 并行：本地已有缓存就直接执行（断网也能用），没有才去 tag 取
  async function loadUtils() {
    const results = await Promise.allSettled(
      UTILS.map((file) => loadOneUtil(file))
    );
    return results.filter((r) => r.status === 'fulfilled' && r.value).length;
  }

  async function loadOneUtil(file) {
    const cached = cacheGet(file);
    if (cached) {
      try {
        new Function(cached)();
        return true;
      } catch (err) {
        console.error('[工具类] 缓存版本执行失败: ' + file + hintCSP(err), err);
        return false;
      }
    }
    const code = await fetchCode(file);
    new Function(code)();
    cacheSet(file, code);
    return true;
  }

  // 取工具类代码：本地 live-server 优先，取不到回落到 tag 快照
  //（本地 404 = 这个文件本地没有，继续试 tag；两边都失败才抛错）
  async function fetchCode(file) {
    let lastErr = null;
    for (const base of CODE_BASES) {
      try {
        return await gmFetch(base + '/' + file);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('工具类取不到: ' + file);
  }

  // ============ 加载 JS 模块 ============
  // 同样按模块名去找同名的 .js（不存在就跳过）；按顺序执行，保证模块之间的依赖顺序。
  // 缓存优先：有缓存先执行（立刻生效），后台检查更新；内容变了只写缓存，下次刷新生效
  //（同一个模块重复执行可能有副作用，所以不热替换）
  async function loadAllJS() {
    let loaded = 0;
    for (const name of SITE_JS) {
      const file = name + '.js';
      const rel = SITE_DIR + '/' + file; // 仓库内相对路径（也是缓存键）
      const cached = cacheGet(rel);

      if (cached) {
        try {
          new Function(cached)();
          loaded++;
        } catch (err) {
          console.error('[JS] 缓存版本执行失败: ' + file + hintCSP(err), err);
        }
        checkJsUpdate(file, rel, cached);
        continue;
      }

      try {
        const got = await fetchData(rel);
        const code = got.text;
        // 用 Function 构造器执行（在页面世界会被页面 CSP 拦下，所以脚本头部写了 @inject-into content）
        // 注意：模块内的代码在全局作用域执行，可直接操作页面
        new Function(code)();
        if (!got.stale) cacheSet(rel, code); // 兜底源的内容可能滞后，不写进缓存
        loaded++;
      } catch (err) {
        // 404 = 这个模块没有 js，属于正常情况，跳过
        if (err.status === 404) continue;
        console.error('[JS] 加载失败: ' + file + hintCSP(err), err);
      }
    }
    return loaded;
  }

  // 后台检查模块更新：只更新缓存 + 提示，重新加载页面后才用新代码
  function checkJsUpdate(file, rel, cached) {
    fetchData(rel)
      .then((got) => {
        if (got.stale) return; // 兜底源可能滞后，不拿它更新缓存
        if (!got.text || got.text === cached) return;
        cacheSet(rel, got.text);
        console.log('[网页大修] ' + file + ' 有新版本，刷新页面后生效');
      })
      .catch((err) => {
        if (err && err.status === 404) return;
        console.warn('[网页大修] 检查 ' + file + ' 更新失败: ' + ((err && err.message) || err));
      });
  }

  // ============ 自动 !important ============
  // 你写的每条声明都会自动补上 !important（已经写了的不会重复加），所以 .less/.css 里不用再手写。
  // 只在「样式规则的声明」上加；下面这些情况会跳过（加了反而会让整条声明被浏览器忽略）：
  //   @keyframes / @-webkit-keyframes     动画关键帧
  //   @font-face / @property / @counter-style / @font-palette-values 等描述符块
  //   CSS 变量（--xxx: ...）               交给页面/组件自己消费，不强制
  const NO_IMPORTANT_AT = [
    '@keyframes',
    '@-webkit-keyframes',
    '@font-face',
    '@property',
    '@counter-style',
    '@font-palette-values',
    '@viewport',
    '@page',
  ];

  function forceImportant(css) {
    if (!FORCE_IMPORTANT) return css;
    const n = css.length;
    let out = '';
    let buf = '';
    let i = 0;
    let quote = '';
    let paren = 0;
    const stack = [{ decls: false, skip: false }]; // 顶层：这里不是声明

    // 在当前段落末尾补 !important（段落正文已经逐字符写进 out，这里只补后缀）
    function closeDecl() {
      const ctx = stack[stack.length - 1];
      const seg = buf;
      buf = '';
      if (!ctx.decls || ctx.skip) return;
      if (seg.indexOf(':') === -1) return;
      if (/^\s*--/.test(seg)) return; // CSS 变量不强制
      if (/!\s*important\s*$/i.test(seg)) return; // 已经有了，不重复
      const tail = /[ \t\r\n]+$/.exec(out);
      if (tail) out = out.slice(0, out.length - tail[0].length);
      out += ' !important';
    }

    while (i < n) {
      const ch = css[i];
      if (quote) {
        // 字符串：原样复制（里面的 ; : !important 都不动）
        out += ch;
        buf += ch;
        if (ch === '\\' && i + 1 < n) {
          out += css[i + 1];
          buf += css[i + 1];
          i += 2;
          continue;
        }
        if (ch === quote) quote = '';
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        out += ch;
        buf += ch;
        i++;
        continue;
      }
      if (ch === '/' && css[i + 1] === '*') {
        const end = css.indexOf('*/', i + 2);
        const chunk = end === -1 ? css.slice(i) : css.slice(i, end + 2);
        out += chunk;
        buf += chunk;
        i += chunk.length;
        continue;
      }
      if (ch === '(') { paren++; out += ch; buf += ch; i++; continue; } // url(...)/:not(...) 里的 ; 不算分隔
      if (ch === ')') { if (paren > 0) paren--; out += ch; buf += ch; i++; continue; }

      if (paren === 0 && ch === '{') {
        const prelude = buf; // prelude 已经逐字符写进 out 了，这里只判断类型
        buf = '';
        out += ch;
        const parent = stack[stack.length - 1];
        if (parent.skip) {
          stack.push({ decls: true, skip: true }); // 描述符块里面继续保持跳过
        } else if (prelude.trim().charAt(0) === '@') {
          const head = prelude.trim().toLowerCase().split(/[\s(]/)[0];
          stack.push(
            NO_IMPORTANT_AT.indexOf(head) !== -1
              ? { decls: true, skip: true }
              : { decls: parent.decls, skip: false } // @media/@supports/@layer…：继承"能不能写声明"
          );
        } else {
          stack.push({ decls: true, skip: false }); // 普通选择器块：里面是声明
        }
        i++;
        continue;
      }
      if (paren === 0 && ch === '}') {
        closeDecl();
        out += ch;
        if (stack.length > 1) stack.pop();
        i++;
        continue;
      }
      if (paren === 0 && ch === ';') {
        closeDecl();
        out += ';';
        i++;
        continue;
      }
      out += ch;
      buf += ch;
      i++;
    }
    closeDecl();
    return out;
  }

  // ============ shadow DOM 注入（CSS 里的注释标记，可选） ============
  // 写在站点的 .less/.css 里（注释不会被浏览器执行；块里的 CSS 只进 shadow root，不进 document）：
  //
  //   /* @shadow(.宿主选择器) */
  //   .shadow 内部的选择器 { ... }
  //   /* @shadow-end */
  //
  // 多层：用嵌套表示路径（外层在 document 里找宿主，内层在「外层 shadow root 内部」找宿主）
  //
  //   /* @shadow(.外层宿主) */
  //     /* @shadow(.内层宿主) */
  //     .inner { ... }
  //     /* @shadow-end */
  //   /* @shadow-end */
  //
  // 语法糖：一层里写多段路径，用 >> 分隔（等价于上面的嵌套）
  //
  //   /* @shadow(.外层宿主 >> .内层宿主) */
  //
  // 说明：只处理 open 的 shadow root；宿主必须是有标签名/属性的真实元素（#shadow-root 本身选不到）。
  const SHADOW_COMMENT = /\/\*([\s\S]*?)\*\//g;
  const SHADOW_START = /^@shadow\s*\(([\s\S]*)\)$/;
  const SHADOW_END = /^@shadow-end$/;
  const SHADOW_SEP = '>>';
  // 沙箱（隔离世界，暴力猴的 @inject-into content）里必须用"页面那个世界"的构造器：
  // 用沙箱里的 CSSStyleSheet 造出来的对象，交给页面的 shadowRoot.adoptedStyleSheets 会被拒绝，
  // 表现就是——普通 CSS 正常，但所有 @shadow 块都不生效。这里优先取 unsafeWindow 上的构造器。
  const PageSheet =
    typeof unsafeWindow !== 'undefined' && unsafeWindow && typeof unsafeWindow.CSSStyleSheet === 'function'
      ? unsafeWindow.CSSStyleSheet
      : typeof CSSStyleSheet === 'function'
        ? CSSStyleSheet
        : null;
  const hasSheetCtor = typeof PageSheet === 'function'; // 能不能用"共享构造样式表"

  const SHADOW_SCAN_MS = 400; // 两次扫描的最小间隔（节流）：滚动/懒加载再频繁也最多这么多次

  const shadowBlocks = []; // [{ key, path, sheet|null, css, roots:Set, styleEls:Map(root → <style>) }]
  const shadowWarned = new Set(); // 只提示一次（同一个问题不重复刷控制台）
  let shadowObserver = null;  // 全站只挂 1 个 document 观察器
  let shadowTree = [];        // 所有 block 的路径合并成的树（公共前缀只查一次）
  let shadowDirty = false;    // 有变动待扫描
  let shadowTimer = null;     // 节流定时器
  let shadowThrottle = 0;     // 上次扫描的时间
  let shadowScrollEnd = 0;    // 滚动停止后的补扫定时器

  // 从 CSS 全文里切出「普通部分」和「shadow 块」（栈式配对，支持嵌套）
  function splitShadowBlocks(css) {
    const plain = [];
    const blocks = [];
    const stack = [];
    let cursor = 0;
    let m;
    SHADOW_COMMENT.lastIndex = 0;

    while ((m = SHADOW_COMMENT.exec(css))) {
      const body = m[1].trim();
      const isStart = SHADOW_START.test(body);
      const isEnd = SHADOW_END.test(body);
      if (!isStart && !isEnd) continue;

      const before = css.slice(cursor, m.index);
      if (stack.length) stack[stack.length - 1].buf.push(before);
      else plain.push(before);
      cursor = SHADOW_COMMENT.lastIndex;

      if (isStart) {
        const raw = SHADOW_START.exec(body)[1].trim();
        if (!raw) throw new Error('@shadow() 括号里要写宿主选择器');
        const parts = raw.split(SHADOW_SEP).map((s) => s.trim()).filter(Boolean);
        const parent = stack.length ? stack[stack.length - 1].path : [];
        stack.push({ path: parent.concat(parts), buf: [] });
      } else {
        const top = stack.pop();
        if (!top) throw new Error('多了一个 /* @shadow-end */（没有对应的 /* @shadow(...) */）');
        blocks.push({ path: top.path, css: top.buf.join('').trim() });
      }
    }

    if (stack.length) {
      throw new Error('有 ' + stack.length + ' 个 /* @shadow(...) */ 没有对应的 /* @shadow-end */');
    }
    plain.push(css.slice(cursor));
    return { plain: plain.join(''), blocks: blocks }; // 不做 trim：没有标记时保证与源文件逐字一致
  }

  // 宿主选择器写错时只报一次（以前每次扫描都刷一条，能把控制台拖垮）
  function resolveHosts(scope, sel) {
    try {
      return Array.prototype.slice.call(scope.querySelectorAll(sel));
    } catch (err) {
      if (!shadowWarned.has('__sel:' + sel)) {
        shadowWarned.add('__sel:' + sel);
        console.error('[shadow] 宿主选择器写法有问题：' + sel);
      }
      return [];
    }
  }

  // 把所有 block 的 path 合并成一棵树：共同前缀（如 bili-comments）只查一次，
  // 而不是每个块、每次扫描都从 document 重新下钻一遍（这是之前卡死的根因之一）
  function buildShadowTree() {
    const root = [];
    for (const block of shadowBlocks) {
      let nodes = root;
      let leaf = null;
      for (const sel of block.path) {
        leaf = null;
        for (const n of nodes) {
          if (n.sel === sel) {
            leaf = n;
            break;
          }
        }
        if (!leaf) {
          leaf = { sel: sel, children: [], blocks: [] };
          nodes.push(leaf);
        }
        nodes = leaf.children;
      }
      if (leaf && leaf.blocks.indexOf(block) === -1) leaf.blocks.push(block);
    }
    return root;
  }

  // 沿树扫描一次：同一层、同一 scope 上的选择器只查询一次
  function collectShadowTargets(nodes, scope, out) {
    for (const node of nodes) {
      const hosts = resolveHosts(scope, node.sel);
      if (!hosts.length) continue;
      for (const block of node.blocks) {
        const list = out.get(block);
        if (list) for (const h of hosts) list.push(h);
        else out.set(block, hosts.slice());
      }
      if (!node.children.length) continue;
      for (const host of hosts) {
        const sr = host.shadowRoot;
        if (sr) collectShadowTargets(node.children, sr, out);
      }
    }
  }

  // 变动 → 标脏并节流合并成一次扫描。
  // 只挂 1 个 document 观察器：以前是"每个中间层 shadow root 各挂一个"，
  // 评论一多就是几十上百个 observer 且从不释放 → 越滚越卡，最后页面无响应。
  function scheduleShadowScan() {
    shadowDirty = true;
    if (shadowTimer) return;
    const wait = Math.max(0, SHADOW_SCAN_MS - (Date.now() - shadowThrottle));
    shadowTimer = setTimeout(function () {
      shadowTimer = null;
      if (!shadowDirty) return;
      shadowDirty = false;
      shadowThrottle = Date.now();
      injectShadowBlocks();
    }, wait);
  }

  // 滚动是懒加载的触发点：滚动中按节流扫；停下后再补扫一次（接住最后一批评论）
  function onShadowScroll() {
    scheduleShadowScan();
    if (shadowScrollEnd) clearTimeout(shadowScrollEnd);
    shadowScrollEnd = setTimeout(function () {
      shadowScrollEnd = 0;
      scheduleShadowScan();
    }, 200);
  }

  function startShadowObserver() {
    if (!shadowBlocks.length) return;
    if (shadowObserver) return; // 已经挂过（含滚动监听），别重复挂
    shadowObserver = new MutationObserver(scheduleShadowScan); // 回调只标脏，不做任何遍历
    shadowObserver.observe(document.documentElement || document, { childList: true, subtree: true });
    window.addEventListener('scroll', onShadowScroll, true);
  }

  // 把一块 CSS 应用到某个 shadow root：
  //  ① 首选共享的构造样式表（省内存、热重载不闪烁）
  //  ② 页面拒绝这个表（跨世界等）→ 自动退化成往 root 里塞一个 <style>（只影响这一个 root）
  // 全程 try/catch：某一块失败不会连累其它块（以前一处异常会让后面所有块都不生效）
  function applyStyleToRoot(block, root) {
    if (block.sheet) {
      try {
        if (root.adoptedStyleSheets.indexOf(block.sheet) === -1) {
          root.adoptedStyleSheets = root.adoptedStyleSheets.concat(block.sheet);
        }
        block.roots.add(root);
        return;
      } catch (err) {
        // 换一个 root 也救不回来 → 这一块以后都走 <style> 模式，只提示一次
        block.sheet = null;
        block.roots.clear();
        if (!shadowWarned.has('__fallback')) {
          shadowWarned.add('__fallback');
          console.warn(
            '[shadow] 共享样式表被拒绝（常见于沙箱/跨世界环境），已自动改用 <style> 注入 shadow root：' +
              ((err && err.message) || err)
          );
        }
      }
    }
    let el = block.styleEls.get(root);
    if (!el) {
      el = document.createElement('style');
      el.setAttribute('data-shadow-for', block.key);
      block.styleEls.set(root, el);
      try { root.appendChild(el); } catch (err) { /* 忽略 */ }
    }
    if (el.textContent !== block.css) el.textContent = block.css;
  }

  function injectShadowBlocks() {
    if (!shadowBlocks.length) return;
    const targets = new Map(); // block → 命中的宿主
    collectShadowTargets(shadowTree, document, targets);

    for (const block of shadowBlocks) {
      const hosts = targets.get(block) || [];
      let sawRoot = false;
      for (const host of hosts) {
        const sr = host.shadowRoot;
        if (!sr) continue;
        sawRoot = true;
        applyStyleToRoot(block, sr);
      }
      // 虚拟列表会不停销毁评论：把已经脱离文档的 root / <style> 清掉，避免无限增长
      if (block.roots.size) {
        block.roots.forEach(function (root) {
          const h = root && root.host;
          if (h && typeof h.isConnected === 'boolean' && !h.isConnected) block.roots.delete(root);
        });
      }
      if (block.styleEls.size) {
        block.styleEls.forEach(function (el, root) {
          const h = root && root.host;
          if (h && typeof h.isConnected === 'boolean' && !h.isConnected) {
            if (el.remove) el.remove();
            block.styleEls.delete(root);
          }
        });
      }
      if (!shadowWarned.has(block.key)) {
        if (!hosts.length) {
          shadowWarned.add(block.key);
          console.warn('[shadow] 没有匹配到宿主，这条标记不生效：' + block.path.join(' ' + SHADOW_SEP + ' '));
        } else if (!sawRoot) {
          shadowWarned.add(block.key);
          console.warn(
            '[shadow] 匹配到的元素没有 shadowRoot（closed 或选择器选错了层），标记不生效：' +
              block.path.join(' ' + SHADOW_SEP + ' ')
          );
        }
      }
    }
  }

  // 应用（首次加载与「重新加载样式」都会走到这里）
  // prune = 本次 CSS 全部加载成功时才清理"已经删掉的标记块"
  function applyShadowBlocks(blocks, prune) {
    // 没有构造样式表也能干活：会自动走 <style> 注入（见 applyStyleToRoot）
    if (!hasSheetCtor && blocks.length && !shadowWarned.has('__nosheet')) {
      shadowWarned.add('__nosheet');
      console.warn('[shadow] 当前环境取不到 CSSStyleSheet，shadow 注入改用 <style> 方式');
    }

    const seen = new Set();
    for (const b of blocks) {
      seen.add(b.key);
      let block = shadowBlocks.find(function (x) { return x.key === b.key; });
      if (!block) {
        let sheet = null;
        if (hasSheetCtor) {
          try { sheet = new PageSheet(); } catch (err) { sheet = null; }
        }
        block = { key: b.key, path: b.path, sheet: sheet, css: b.css, roots: new Set(), styleEls: new Map() };
        shadowBlocks.push(block);
      } else {
        block.path = b.path;
        block.css = b.css;
      }
      if (block.sheet) {
        try {
          block.sheet.replaceSync(b.css); // 共享 sheet：热重载时所有 root 一起更新，不闪烁
        } catch (err) {
          block.sheet = null; // 这个表不可用 → 之后统一走 <style> 模式
        }
      }
      if (!block.sheet) {
        // <style> 模式：就地更新每个 root 里的元素（不删除重建 → 不闪烁）
        block.styleEls.forEach(function (el) { el.textContent = b.css; });
      }
    }

    if (prune) {
      for (const block of shadowBlocks) {
        if (seen.has(block.key)) continue;
        try { if (block.sheet) block.sheet.replaceSync(''); } catch (err) { /* 忽略 */ }
        block.roots.clear();
        block.styleEls.forEach(function (el) { if (el.remove) el.remove(); });
        block.styleEls.clear();
      }
    }

    shadowTree = buildShadowTree(); // 路径合并成树（块有增删时才重建）
    injectShadowBlocks();
    startShadowObserver();
  }

  // 临时退出脚本时：把注入的样式从各 shadow root 上摘掉，并停掉观察器
  function removeShadowStyles() {
    if (shadowTimer) { clearTimeout(shadowTimer); shadowTimer = null; }
    if (shadowScrollEnd) { clearTimeout(shadowScrollEnd); shadowScrollEnd = 0; }
    if (shadowObserver) { shadowObserver.disconnect(); shadowObserver = null; }
    window.removeEventListener('scroll', onShadowScroll, true);
    shadowDirty = false;
    for (const block of shadowBlocks) {
      if (block.sheet) {
        for (const root of block.roots) {
          try {
            root.adoptedStyleSheets = root.adoptedStyleSheets.filter(function (s) { return s !== block.sheet; });
          } catch (err) { /* 忽略 */ }
        }
      }
      block.roots.clear();
      block.styleEls.forEach(function (el) { if (el.remove) el.remove(); });
      block.styleEls.clear();
    }
  }

  // ============ 运行时开关（暴力猴菜单） ============
  const SWITCH_KEY = 'enabled';
  let running = GM_getValue(SWITCH_KEY, true); // 默认启用

  function removeAllCSS() {
    document.querySelectorAll('style[data-module-css]').forEach((el) => el.remove());
    removeShadowStyles();
  }

  function setRunning(on) {
    running = on;
    GM_setValue(SWITCH_KEY, on);
    if (on) {
      reloadStyles();
      console.log('[网页大修] 已启用（样式已重新加载）');
    } else {
      removeAllCSS();
      console.log('[网页大修] 已临时退出（样式已移除；已执行的 JS 模块需刷新页面才会失效）');
    }
  }

  // 菜单项固定，每次切换不重复注册
  // 改完 CSS 后点「重新加载样式」即可生效（手动刷新，不做定时轮询，避免组件闪烁）
  GM_registerMenuCommand('重新加载样式（手动刷新）', () => {
    if (running) reloadStyles();
    else setRunning(true); // 处于临时退出状态时，点它就等于恢复启用并加载
  });
  GM_registerMenuCommand('临时退出脚本（移除样式，便于对比）', () => setRunning(false));
  GM_registerMenuCommand('重新启用脚本（加载样式）', () => setRunning(true));

  // 临时退出状态下，本次页面不加载任何资源
  if (!running) {
    console.log('[网页大修] 当前为临时退出状态，本次不加载样式（可用暴力猴菜单重新启用）');
    return;
  }

  // ============ 启动 ============
  boot();
})();
