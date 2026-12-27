// ==UserScript==
// @name         AI-Chat-Export
// @namespace    local.maaren.userscripts
// @version      0.1.0
// @description  Export AI chats to Markdown, text, JSON, HTML or DOCX from Claude, ChatGPT, Gemini and more (port of AI-Chat-Export 1.0.0)
// @match        https://claude.ai/*
// @match        https://chatgpt.com/*
// @match        https://chat.deepseek.com/*
// @match        https://chat.mistral.ai/*
// @match        https://gemini.google.com/*
// @match        https://chat.qwenlm.ai/*
// @match        https://chat.qwen.ai/*
// @match        https://meta.ai/*
// @match        https://www.meta.ai/*
// @match        https://perplexity.ai/*
// @match        https://www.perplexity.ai/*
// @match        https://www.google.com/search*
// @run-at       document-idle
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.setClipboard
// @grant        GM.openInTab
// @grant        GM.xmlHttpRequest
// @noframes
// ==/UserScript==

// Port of the Firefox extension AI-Chat-Export 1.0.0 by SSoggyTacoMan (https://github.com/SSoggyTacoMan/AI-Chat-Export, GPL-3.0).
// Includes Turndown (MIT, https://github.com/mixmark-io/turndown). Differences are listed in src/ai-chat-export/NOTES.md.

(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // src/ai-chat-export/src/export-utils.js
  var require_export_utils = __commonJS({
    "src/ai-chat-export/src/export-utils.js"(exports, module) {
      var SITE_CONFIG = {
        "claude.ai": { name: "Claude", source: "claude", type: "api" },
        "chatgpt.com": { name: "ChatGPT", source: "chatgpt", type: "dom" },
        "chat.deepseek.com": { name: "DeepSeek", source: "deepseek", type: "dom" },
        "chat.mistral.ai": { name: "Mistral", source: "mistral", type: "dom" },
        "gemini.google.com": { name: "Gemini", source: "gemini", type: "dom" },
        "chat.qwenlm.ai": { name: "Qwen", source: "qwen", type: "dom" }
      };
      function getBotName(source) {
        if (!source || source === "user" || source === "human") return "You";
        const entry = Object.values(SITE_CONFIG).find((c) => c.source === source);
        return entry ? entry.name : "Assistant";
      }
      var transformExcerptBlocks = (message, transformExcerpt) => globalThis.AIChatExportExcerptUtils.transformExcerptBlocks(
        message,
        transformExcerpt
      );
      function normalizeMessageMarkdown(message) {
        return transformExcerptBlocks(message, (excerptContent) => {
          if (!excerptContent) return "";
          const quotedLines = excerptContent.split(/\r?\n/).map((line) => `> ${line}`).join("\n");
          return `> **Quoted excerpt**
>
${quotedLines}`;
        });
      }
      function markdownToPlainText(message) {
        return normalizeMessageMarkdown(message).replace(/```[\w-]*\r?\n([\s\S]*?)\r?\n```/g, (_, code) => code.trim()).replace(/^>\s?/gm, "").replace(/^#{1,6}\s+/gm, "").replace(/\*\*\*(.+?)\*\*\*/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").replace(/~~(.+?)~~/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)").replace(/^\|\s*:?-+:?\s*(\|\s*:?-+:?\s*)+$/gm, "").replace(/\|/g, " | ").replace(/\n{3,}/g, "\n\n").trim();
      }
      function convertToMarkdown3(title, messages) {
        return [
          `# ${title}

`,
          ...messages.map(({ source, message, thinking }) => {
            const role = getBotName(source);
            const thinkingBlock = thinking ? `
> **Thinking:**
${thinking.split("\n").map((l) => `> ${l}`).join("\n")}
` : "";
            return `## ${role}

${thinkingBlock}${normalizeMessageMarkdown(message)}

---

`;
          })
        ].join("");
      }
      function convertToText2(title, messages) {
        const result = [`${title}
${"=".repeat(title.length)}

`];
        messages.forEach(({ source, message, thinking }) => {
          const role = getBotName(source);
          if (thinking) result.push(`[Thinking]
${thinking}

`);
          const plain = markdownToPlainText(message);
          result.push(`${role}:
${plain}

`);
        });
        return result.join("");
      }
      function convertToHTML2(title, messages) {
        const esc = (str) => str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const safeHref = (url) => {
          const scheme = url.replace(/[\x00-\x20\x7f-\x9f]/g, "").match(/^([a-z][a-z0-9+.-]*):/i);
          if (scheme && !["http", "https", "mailto", "ftp", "tel"].includes(scheme[1].toLowerCase())) return "#";
          return url.replace(/"/g, "&quot;");
        };
        function markdownToHTML(text) {
          text = normalizeMessageMarkdown(text);
          const codeBlocks = [];
          text = text.replace(/```([\w-]*)\r?\n([\s\S]*?)\r?\n```/g, (_, lang, code) => {
            const idx = codeBlocks.push({ lang, code: esc(code) }) - 1;
            return `\0CODE${idx}\0`;
          });
          const inlineCodes = [];
          text = text.replace(/`([^`\n]+)`/g, (_, code) => {
            const idx = inlineCodes.push(esc(code)) - 1;
            return `\0IC${idx}\0`;
          });
          text = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
          text = text.replace(
            /((?:[^\n|]*\|[^\n]*\n)+)/g,
            (block) => {
              const lines = block.trim().split("\n");
              if (lines.length < 2) return block;
              const sep = lines[1];
              if (!/^[\s|:\-]+$/.test(sep)) return block;
              const parseRegex = /[^|\s](?:[^|]*[^|\s])?/g;
              const headers = lines[0].match(parseRegex) || [];
              let theadInner = "";
              for (let i = 0; i < headers.length; i++) {
                theadInner += `<th>${applyInline(headers[i])}</th>`;
              }
              const thead = `<thead><tr>${theadInner}</tr></thead>`;
              let tbodyInner = "";
              for (let i = 2; i < lines.length; i++) {
                const rowMatch = lines[i].match(parseRegex);
                if (rowMatch) {
                  let trInner = "";
                  for (let j = 0; j < rowMatch.length; j++) {
                    trInner += `<td>${applyInline(rowMatch[j])}</td>`;
                  }
                  tbodyInner += `<tr>${trInner}</tr>
`;
                } else {
                  tbodyInner += `<tr></tr>
`;
                }
              }
              const tbody = tbodyInner ? `<tbody>${tbodyInner.slice(0, -1)}</tbody>` : "";
              return `<table>${thead}${tbody}</table>

`;
            }
          );
          text = text.replace(
            /^(#{1,6})\s+(.+)$/gm,
            (_, h, content) => `<h${h.length}>${applyInline(content)}</h${h.length}>`
          );
          text = text.replace(/^((?:>.*\n?)+)/gm, (match) => {
            const inner = match.replace(/^>\s?/gm, "").trim();
            return `<blockquote>${applyInline(inner)}</blockquote>`;
          });
          text = text.replace(/^((?:[*\-]\s.+\n?)+)/gm, (block) => {
            const items = block.trim().split("\n").map((l) => l.replace(/^[*\-]\s/, ""));
            return `<ul>${items.map((i) => `<li>${applyInline(i)}</li>`).join("")}</ul>`;
          });
          text = text.replace(/^((?:\d+\.\s.+\n?)+)/gm, (block) => {
            const items = block.trim().split("\n").map((l) => l.replace(/^\d+\.\s/, ""));
            return `<ol>${items.map((i) => `<li>${applyInline(i)}</li>`).join("")}</ol>`;
          });
          text = text.replace(/^[-*_]{3,}$/gm, "<hr>");
          text = text.split(/\n{2,}/).map((para) => {
            const t = para.trim();
            if (!t) return "";
            if (/^<(h[1-6]|ul|ol|li|table|blockquote|pre|hr|div)/.test(t)) return t;
            if (t.startsWith("\0CODE")) return t;
            return `<p>${applyInline(t.replace(/\n/g, " "))}</p>`;
          }).join("\n");
          text = text.replace(/\x00CODE(\d+)\x00/g, (_, idx) => {
            const b = codeBlocks[parseInt(idx)];
            if (!b) return "";
            return `<pre><code${b.lang ? ` class="language-${b.lang}"` : ""}>${b.code}</code></pre>`;
          });
          function applyInline(s) {
            return s.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/~~(.+?)~~/g, "<del>$1</del>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${safeHref(url)}">${label}</a>`).replace(/\x00IC(\d+)\x00/g, (_, i) => `<code>${inlineCodes[parseInt(i)]}</code>`);
          }
          return text;
        }
        const mainSource = messages.find((m) => m.source !== "user" && m.source !== "human")?.source || "assistant";
        const botName = getBotName(mainSource);
        let html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px 20px; background: #121212; color: #e5e7eb; line-height: 1.6; }
h1.title { font-size: 1.8rem; color: #ffffff; text-align: center; padding: 0 0 8px; margin: 0; font-weight: 700; letter-spacing: -0.02em; }
p.subtitle { text-align: center; color: #9ca3af; font-size: 0.85rem; margin-bottom: 40px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
article { margin: 24px 0; padding: 24px; border-radius: 16px; transition: all 0.2s; }
article.human { background: #1e1e1e; border: 1px solid #333333; }
article.assistant { background: #1a1e24; border: 1px solid #2d3748; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
.role { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px; }
article.human .role { color: #9ca3af; }
article.assistant .role { color: #60a5fa; }
.content p { margin: 12px 0; font-size: 15px; color: #d1d5db; }
.content p:first-child { margin-top: 0; }
.content p:last-child { margin-bottom: 0; }
.content h1, .content h2, .content h3, .content h4, .content h5, .content h6 { color: #ffffff; margin: 24px 0 12px; font-weight: 600; }
.content h1 { font-size: 1.4rem; } .content h2 { font-size: 1.2rem; } .content h3 { font-size: 1.1rem; }
.content ul, .content ol { padding-left: 24px; margin: 12px 0; color: #d1d5db; }
.content li { margin: 4px 0; font-size: 15px; }
.content strong { font-weight: 600; color: #ffffff; }
.content em { font-style: italic; }
.content del { text-decoration: line-through; color: #6b7280; }
.content a { color: #60a5fa; text-decoration: none; border-bottom: 1px solid transparent; transition: border-color 0.2s; }
.content a:hover { border-bottom-color: #60a5fa; }
.content blockquote { border-left: 4px solid #4b5563; padding: 8px 16px; margin: 16px 0; color: #9ca3af; font-style: italic; background: rgba(75, 85, 99, 0.1); border-radius: 0 8px 8px 0; }
pre { background: #0d1117; padding: 16px; border-radius: 12px; overflow-x: auto; margin: 16px 0; border: 1px solid #30363d; }
code { font-family: 'SF Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; }
:not(pre) > code { background: rgba(255, 255, 255, 0.1); padding: 3px 6px; border-radius: 6px; font-size: 13px; color: #e5e7eb; }
table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; border-radius: 8px; overflow: hidden; box-shadow: 0 0 0 1px #30363d; }
th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid #30363d; color: #d1d5db; }
th { background: #161b22; font-weight: 600; color: #ffffff; }
tr:last-child td { border-bottom: none; }
hr { border: none; border-top: 1px solid #30363d; margin: 24px 0; }
.thinking { margin-bottom: 16px; border: 1px dashed #4b5563; border-radius: 8px; padding: 12px; background: rgba(0,0,0,0.2); }
.thinking summary { font-size: 12px; font-weight: 600; color: #9ca3af; cursor: pointer; text-transform: uppercase; letter-spacing: 0.05em; outline: none; }
.thinking div { margin-top: 12px; font-size: 13px; color: #9ca3af; font-style: italic; border-top: 1px solid #30363d; padding-top: 12px; line-height: 1.5; }
</style>
</head>
<body>
<h1 class="title">${esc(title)}</h1>
<p class="subtitle">AI Chat Export • ${esc(botName)}</p>
`;
        messages.forEach(({ source, message, thinking }) => {
          const role = getBotName(source);
          const cls = source === "user" ? "human" : "assistant";
          const thinkingHtml = thinking ? `<details class="thinking"><summary>Thinking process</summary><div>${esc(thinking).replace(/\n/g, "<br>")}</div></details>` : "";
          html += `<article class="${cls}" data-role="${source}">
<div class="role">${esc(role)}</div>
${thinkingHtml}<div class="content">${markdownToHTML(message)}</div>
</article>
`;
        });
        html += `</body>
</html>`;
        return html;
      }
      function convertToJSON2(title, messages) {
        const normalizedMessages = messages.map(({ source, message }) => ({
          source,
          message: normalizeMessageMarkdown(message)
        }));
        return JSON.stringify(
          {
            title,
            exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
            messages: normalizedMessages
          },
          null,
          2
        );
      }
      var _crc32Table = null;
      function getCRC32Table() {
        if (_crc32Table) return _crc32Table;
        _crc32Table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
          let c = i;
          for (let j = 0; j < 8; j++) {
            c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
          }
          _crc32Table[i] = c;
        }
        return _crc32Table;
      }
      function crc32(data) {
        let crc = 4294967295;
        const table = getCRC32Table();
        for (let i = 0; i < data.length; i++) {
          crc = crc >>> 8 ^ table[(crc ^ data[i]) & 255];
        }
        return (crc ^ 4294967295) >>> 0;
      }
      function createMinimalZip(files) {
        const encoder = new TextEncoder();
        const parts = [];
        const centralHeaders = [];
        let offset = 0;
        files.forEach((file) => {
          const nameBytes = encoder.encode(file.name);
          const data = file.content;
          const crc = crc32(data);
          const local = new Uint8Array(30 + nameBytes.length);
          const lv = new DataView(local.buffer);
          lv.setUint32(0, 67324752, true);
          lv.setUint16(4, 20, true);
          lv.setUint16(6, 0, true);
          lv.setUint16(8, 0, true);
          lv.setUint16(10, 0, true);
          lv.setUint16(12, 0, true);
          lv.setUint32(14, crc, true);
          lv.setUint32(18, data.length, true);
          lv.setUint32(22, data.length, true);
          lv.setUint16(26, nameBytes.length, true);
          lv.setUint16(28, 0, true);
          local.set(nameBytes, 30);
          const central = new Uint8Array(46 + nameBytes.length);
          const cv = new DataView(central.buffer);
          cv.setUint32(0, 33639248, true);
          cv.setUint16(4, 20, true);
          cv.setUint16(6, 20, true);
          cv.setUint16(8, 0, true);
          cv.setUint16(10, 0, true);
          cv.setUint16(12, 0, true);
          cv.setUint16(14, 0, true);
          cv.setUint32(16, crc, true);
          cv.setUint32(20, data.length, true);
          cv.setUint32(24, data.length, true);
          cv.setUint16(28, nameBytes.length, true);
          cv.setUint16(30, 0, true);
          cv.setUint16(32, 0, true);
          cv.setUint16(34, 0, true);
          cv.setUint16(36, 0, true);
          cv.setUint32(38, 0, true);
          cv.setUint32(42, offset, true);
          central.set(nameBytes, 46);
          centralHeaders.push(central);
          parts.push(local, data);
          offset += local.length + data.length;
        });
        const centralStart = offset;
        let centralSize = 0;
        centralHeaders.forEach((h) => centralSize += h.length);
        const eocd = new Uint8Array(22);
        const ev = new DataView(eocd.buffer);
        ev.setUint32(0, 101010256, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, files.length, true);
        ev.setUint16(10, files.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, centralStart, true);
        ev.setUint16(20, 0, true);
        const totalLength = offset + centralSize + 22;
        const result = new Uint8Array(totalLength);
        let pos = 0;
        parts.forEach((p) => {
          result.set(p, pos);
          pos += p.length;
        });
        centralHeaders.forEach((h) => {
          result.set(h, pos);
          pos += h.length;
        });
        result.set(eocd, pos);
        return result;
      }
      function convertToDOCX2(title, messages) {
        const encoder = new TextEncoder();
        function escapeXML(str) {
          return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        }
        let paragraphs = "";
        paragraphs += `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="48"/></w:rPr><w:t xml:space="preserve">${escapeXML(title)}</w:t></w:r></w:p>`;
        messages.forEach(({ source, message, thinking }) => {
          const role = getBotName(source);
          const color = source === "user" ? "666666" : "D97757";
          paragraphs += `<w:p><w:r><w:rPr><w:b/><w:color w:val="${color}"/><w:sz w:val="28"/></w:rPr><w:t>${escapeXML(role)}</w:t></w:r></w:p>`;
          const lines = markdownToPlainText(message).split("\n");
          paragraphs += lines.map((line) => `<w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${escapeXML(line)}</w:t></w:r></w:p>`).join("");
          paragraphs += `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="CCCCCC"/></w:pBdr></w:pPr></w:p>`;
        });
        const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
        const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
        const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`;
        const wordRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
        const files = [
          { name: "[Content_Types].xml", content: encoder.encode(contentTypes) },
          { name: "_rels/.rels", content: encoder.encode(rels) },
          { name: "word/document.xml", content: encoder.encode(documentXml) },
          {
            name: "word/_rels/document.xml.rels",
            content: encoder.encode(wordRels)
          }
        ];
        return createMinimalZip(files);
      }
      function sanitizeFilename2(name) {
        return name.replace(/[^a-z0-9_\-\s]/gi, "").replace(/\s+/g, "_").substring(0, 100) || "conversation";
      }
      if (typeof module !== "undefined" && module.exports) {
        module.exports = {
          convertToJSON: convertToJSON2,
          convertToMarkdown: convertToMarkdown3,
          convertToText: convertToText2,
          convertToHTML: convertToHTML2,
          convertToDOCX: convertToDOCX2,
          sanitizeFilename: sanitizeFilename2
        };
      }
    }
  });

  // shared/dom.js
  function debounce(fn, ms) {
    let timer = null;
    const debounced = (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn(...args);
      }, ms);
    };
    debounced.cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    return debounced;
  }
  function observe(root, callback, options = { childList: true, subtree: true }) {
    const observer = new MutationObserver(callback);
    const onVisibility = () => {
      observer.disconnect();
      if (document.hidden) return;
      observer.observe(root, options);
      callback([], observer);
    };
    observer.observe(root, options);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }
  function onUrlChange(callback) {
    let last = location.href;
    const check = () => {
      if (location.href === last) return;
      last = location.href;
      callback(last);
    };
    const stops = [];
    const listen = (target, type) => {
      target.addEventListener(type, check);
      stops.push(() => target.removeEventListener(type, check));
    };
    listen(window, "popstate");
    listen(window, "hashchange");
    if (window.navigation) {
      listen(window.navigation, "currententrychange");
    } else {
      const timer = setInterval(() => {
        if (!document.hidden) check();
      }, 1e3);
      stops.push(() => clearInterval(timer));
    }
    return () => stops.forEach((stop) => stop());
  }
  function createElement(tag, props = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === void 0 || value === null) continue;
      if (key === "class") element.className = value;
      else if (key === "text") element.textContent = value;
      else if (key.startsWith("on")) element.addEventListener(key.slice(2), value);
      else if (key in element && key !== "role") element[key] = value;
      else element.setAttribute(key, value);
    }
    element.append(...children.filter((child) => child !== void 0 && child !== null));
    return element;
  }
  function createIcon(paths, size = 18) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    const attributes = {
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.75,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    };
    for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
    for (const d of [].concat(paths)) {
      const path = document.createElementNS(namespace, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
  }

  // shared/gm.js
  var FALLBACK_PREFIX = "__userscript_gm__:";
  var hasGM = (name) => typeof GM === "object" && GM !== null && typeof GM[name] === "function";
  async function gmGet(key, defaultValue) {
    if (hasGM("getValue")) return GM.getValue(key, defaultValue);
    const raw = localStorage.getItem(FALLBACK_PREFIX + key);
    return raw === null ? defaultValue : JSON.parse(raw);
  }
  async function gmSet(key, value) {
    if (hasGM("setValue")) return GM.setValue(key, value);
    localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value));
  }
  async function copyText(text) {
    if (hasGM("setClipboard") && await GM.setClipboard(text, "text/plain") !== false) return;
    await navigator.clipboard.writeText(text);
  }
  async function gmFetch(url, { method = "GET", headers = {}, body, timeout = 3e4 } = {}) {
    if (!hasGM("xmlHttpRequest")) return fetch(url, { method, headers, body });
    const response = await GM.xmlHttpRequest({
      url,
      method,
      headers,
      data: body,
      timeout,
      responseType: "text",
      overrideMimeType: "",
      user: "",
      password: ""
    });
    if (!response?.status) throw new TypeError(`Network request failed: ${method} ${url}`);
    const text = response.responseText ?? response.response ?? "";
    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      statusText: response.statusText || "",
      url: response.responseURL || url,
      text: async () => text,
      json: async () => JSON.parse(text)
    };
  }

  // shared/styles.js
  var canAdopt = () => typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype && "adoptedStyleSheets" in Document.prototype;
  function addStyle(css, root = document) {
    if (canAdopt()) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      const attach2 = () => {
        if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      };
      attach2();
      return {
        attach: attach2,
        remove: () => {
          root.adoptedStyleSheets = root.adoptedStyleSheets.filter((other) => other !== sheet);
        }
      };
    }
    const style = document.createElement("style");
    style.textContent = css;
    const attach = () => {
      if (!style.isConnected) (root === document ? document.head || document.documentElement : root).append(style);
    };
    attach();
    return { attach, remove: () => style.remove() };
  }

  // shared/theme.css
  var theme_default = ":host {\n  all: initial;\n  color-scheme: light dark;\n  --us-ground: #ffffff;\n  --us-ground-2: #f4f5f7;\n  --us-ink: #1c1d21;\n  --us-ink-2: #5d6169;\n  --us-rule: #e2e4e8;\n  --us-accent: #2563eb;\n  --us-accent-ink: #ffffff;\n  --us-danger: #c2281d;\n  --us-shadow: 0 8px 28px rgba(0, 0, 0, 0.22), 0 1px 3px rgba(0, 0, 0, 0.12);\n  font: 13px/1.45 system-ui, -apple-system, sans-serif;\n  color: var(--us-ink);\n}\n\n@media (prefers-color-scheme: dark) {\n  :host {\n    --us-ground: #1f2024;\n    --us-ground-2: #2a2c31;\n    --us-ink: #ecedf0;\n    --us-ink-2: #a3a7b0;\n    --us-rule: #383b42;\n    --us-accent: #6b9bff;\n    --us-accent-ink: #10131a;\n    --us-danger: #ff8a80;\n    --us-shadow: 0 10px 32px rgba(0, 0, 0, 0.55), 0 1px 3px rgba(0, 0, 0, 0.4);\n  }\n}\n\n*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n\n[hidden] {\n  display: none !important;\n}\n\nbutton,\ninput,\nselect {\n  font: inherit;\n  color: inherit;\n}\n\nbutton {\n  cursor: pointer;\n}\n\n:focus-visible {\n  outline: 2px solid var(--us-accent);\n  outline-offset: 2px;\n}\n\n.us-button {\n  padding: 6px 12px;\n  border: 1px solid var(--us-rule);\n  border-radius: 8px;\n  background: var(--us-ground-2);\n}\n\n.us-button:hover {\n  border-color: var(--us-ink-2);\n}\n\n.us-button[disabled] {\n  opacity: 0.5;\n  cursor: default;\n}\n\n.us-button--primary {\n  border-color: transparent;\n  background: var(--us-accent);\n  color: var(--us-accent-ink);\n}\n";

  // shared/ui-host.js
  function createUiHost(id, css) {
    document.getElementById(id)?.remove();
    const host = document.createElement("div");
    host.id = id;
    const root = host.attachShadow({ mode: "open" });
    addStyle(theme_default, root);
    if (css) addStyle(css, root);
    (document.body || document.documentElement).append(host);
    return { host, root };
  }

  // shared/floating-button.css
  var floating_button_default = ".us-fab {\n  position: fixed;\n  right: var(--us-fab-right, 20px);\n  bottom: var(--us-fab-bottom, 20px);\n  z-index: 2147483646;\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  height: 36px;\n  min-width: 36px;\n  padding: 0 12px;\n  border: 1px solid var(--us-rule);\n  border-radius: 18px;\n  background: var(--us-ground);\n  color: var(--us-ink);\n  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);\n  touch-action: none;\n  user-select: none;\n  -webkit-user-select: none;\n}\n\n.us-fab:hover {\n  background: var(--us-ground-2);\n}\n\n.us-fab--icon {\n  justify-content: center;\n  padding: 0;\n}\n\n.us-fab--dragging {\n  cursor: grabbing;\n}\n";

  // shared/floating-button.js
  var DRAG_THRESHOLD_PX = 5;
  var MARGIN_PX = 8;
  function createFloatingButton({ id, label, title, icon, positionKey, onClick }) {
    const { host, root } = createUiHost(id, floating_button_default);
    const button = createElement(
      "button",
      { type: "button", class: label ? "us-fab" : "us-fab us-fab--icon", title, "aria-label": title },
      icon,
      label && createElement("span", { text: label })
    );
    root.append(button);
    const clamp = (value, max) => Math.min(Math.max(MARGIN_PX, value), Math.max(MARGIN_PX, max));
    let placed = null;
    const moveTo = ({ right, bottom }) => {
      placed = { right, bottom };
      host.style.setProperty("--us-fab-right", `${clamp(right, window.innerWidth - button.offsetWidth - MARGIN_PX)}px`);
      host.style.setProperty("--us-fab-bottom", `${clamp(bottom, window.innerHeight - button.offsetHeight - MARGIN_PX)}px`);
    };
    const position = () => {
      const rect = button.getBoundingClientRect();
      return { right: window.innerWidth - rect.right, bottom: window.innerHeight - rect.bottom };
    };
    let drag = null;
    let suppressClick = false;
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, start: position(), moved: false };
      suppressClick = false;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        button.classList.add("us-fab--dragging");
      }
      moveTo({ right: drag.start.right - dx, bottom: drag.start.bottom - dy });
    });
    const endDrag = () => {
      if (drag?.moved) {
        suppressClick = true;
        button.classList.remove("us-fab--dragging");
        if (positionKey) gmSet(positionKey, position());
      }
      drag = null;
    };
    button.addEventListener("pointerup", endDrag);
    button.addEventListener("pointercancel", endDrag);
    button.addEventListener("click", (event) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      onClick(event);
    });
    if (positionKey) {
      gmGet(positionKey).then((saved) => {
        if (saved && Number.isFinite(saved.right) && Number.isFinite(saved.bottom)) moveTo(saved);
      });
    }
    const reclamp = () => placed && moveTo(placed);
    window.addEventListener("resize", reclamp);
    return {
      host,
      button,
      setVisible: (visible) => {
        button.hidden = !visible;
      },
      attach: () => {
        if (!host.isConnected) (document.body || document.documentElement).append(host);
      },
      remove: () => {
        window.removeEventListener("resize", reclamp);
        host.remove();
      }
    };
  }

  // src/ai-chat-export/src/content/parsers/base.js
  var ChatParser = class {
    constructor() {
    }
    /**
     * Checks if this parser can handle the current URL
     * @param {string} url
     * @returns {boolean}
     */
    isAvailable(_url) {
      throw new Error("Not implemented");
    }
    /**
     * Parses the current page content into a standardized format
     * @returns {Promise<{ title: string, messages: Array<{role: string, content: string}>, metadata?: Record<string, string> }>}
     */
    async parse() {
      throw new Error("Not implemented");
    }
  };

  // src/ai-chat-export/src/content/lib/turndown.js
  var TurndownService = (function() {
    "use strict";
    function extend(destination) {
      for (var i = 1; i < arguments.length; i++) {
        var source = arguments[i];
        for (var key in source) {
          if (source.hasOwnProperty(key)) destination[key] = source[key];
        }
      }
      return destination;
    }
    function repeat(character, count) {
      return Array(count + 1).join(character);
    }
    function trimLeadingNewlines(string) {
      return string.replace(/^\n*/, "");
    }
    function trimTrailingNewlines(string) {
      var indexEnd = string.length;
      while (indexEnd > 0 && string[indexEnd - 1] === "\n") indexEnd--;
      return string.substring(0, indexEnd);
    }
    function trimNewlines(string) {
      return trimTrailingNewlines(trimLeadingNewlines(string));
    }
    var blockElements = [
      "ADDRESS",
      "ARTICLE",
      "ASIDE",
      "AUDIO",
      "BLOCKQUOTE",
      "BODY",
      "CANVAS",
      "CENTER",
      "DD",
      "DIR",
      "DIV",
      "DL",
      "DT",
      "FIELDSET",
      "FIGCAPTION",
      "FIGURE",
      "FOOTER",
      "FORM",
      "FRAMESET",
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "HEADER",
      "HGROUP",
      "HR",
      "HTML",
      "ISINDEX",
      "LI",
      "MAIN",
      "MENU",
      "NAV",
      "NOFRAMES",
      "NOSCRIPT",
      "OL",
      "OUTPUT",
      "P",
      "PRE",
      "SECTION",
      "TABLE",
      "TBODY",
      "TD",
      "TFOOT",
      "TH",
      "THEAD",
      "TR",
      "UL"
    ];
    function isBlock(node) {
      return is(node, blockElements);
    }
    var voidElements = [
      "AREA",
      "BASE",
      "BR",
      "COL",
      "COMMAND",
      "EMBED",
      "HR",
      "IMG",
      "INPUT",
      "KEYGEN",
      "LINK",
      "META",
      "PARAM",
      "SOURCE",
      "TRACK",
      "WBR"
    ];
    function isVoid(node) {
      return is(node, voidElements);
    }
    function hasVoid(node) {
      return has(node, voidElements);
    }
    var meaningfulWhenBlankElements = [
      "A",
      "TABLE",
      "THEAD",
      "TBODY",
      "TFOOT",
      "TH",
      "TD",
      "IFRAME",
      "SCRIPT",
      "AUDIO",
      "VIDEO"
    ];
    function isMeaningfulWhenBlank(node) {
      return is(node, meaningfulWhenBlankElements);
    }
    function hasMeaningfulWhenBlank(node) {
      return has(node, meaningfulWhenBlankElements);
    }
    function is(node, tagNames) {
      return tagNames.indexOf(node.nodeName) >= 0;
    }
    function has(node, tagNames) {
      return node.getElementsByTagName && tagNames.some(function(tagName) {
        return node.getElementsByTagName(tagName).length;
      });
    }
    var rules = {};
    rules.paragraph = {
      filter: "p",
      replacement: function(content) {
        return "\n\n" + content + "\n\n";
      }
    };
    rules.lineBreak = {
      filter: "br",
      replacement: function(content, node, options) {
        return options.br + "\n";
      }
    };
    rules.heading = {
      filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
      replacement: function(content, node, options) {
        var hLevel = Number(node.nodeName.charAt(1));
        if (options.headingStyle === "setext" && hLevel < 3) {
          var underline = repeat(hLevel === 1 ? "=" : "-", content.length);
          return "\n\n" + content + "\n" + underline + "\n\n";
        } else {
          return "\n\n" + repeat("#", hLevel) + " " + content + "\n\n";
        }
      }
    };
    rules.blockquote = {
      filter: "blockquote",
      replacement: function(content) {
        content = trimNewlines(content).replace(/^/gm, "> ");
        return "\n\n" + content + "\n\n";
      }
    };
    rules.list = {
      filter: ["ul", "ol"],
      replacement: function(content, node) {
        var parent = node.parentNode;
        if (parent.nodeName === "LI" && parent.lastElementChild === node) {
          return "\n" + content;
        } else {
          return "\n\n" + content + "\n\n";
        }
      }
    };
    rules.listItem = {
      filter: "li",
      replacement: function(content, node, options) {
        var prefix = options.bulletListMarker + "   ";
        var parent = node.parentNode;
        if (parent.nodeName === "OL") {
          var start2 = parent.getAttribute("start");
          var index = Array.prototype.indexOf.call(parent.children, node);
          prefix = (start2 ? Number(start2) + index : index + 1) + ".  ";
        }
        var isParagraph = /\n$/.test(content);
        content = trimNewlines(content) + (isParagraph ? "\n" : "");
        content = content.replace(/\n/gm, "\n" + " ".repeat(prefix.length));
        return prefix + content + (node.nextSibling ? "\n" : "");
      }
    };
    rules.indentedCodeBlock = {
      filter: function(node, options) {
        return options.codeBlockStyle === "indented" && node.nodeName === "PRE" && node.firstChild && node.firstChild.nodeName === "CODE";
      },
      replacement: function(content, node, options) {
        return "\n\n    " + node.firstChild.textContent.replace(/\n/g, "\n    ") + "\n\n";
      }
    };
    rules.fencedCodeBlock = {
      filter: function(node, options) {
        return options.codeBlockStyle === "fenced" && node.nodeName === "PRE" && node.firstChild && node.firstChild.nodeName === "CODE";
      },
      replacement: function(content, node, options) {
        var className = node.firstChild.getAttribute("class") || "";
        var language = (className.match(/language-(\S+)/) || [null, ""])[1];
        var code = node.firstChild.textContent;
        var fenceChar = options.fence.charAt(0);
        var fenceSize = 3;
        var fenceInCodeRegex = new RegExp("^" + fenceChar + "{3,}", "gm");
        var match;
        while (match = fenceInCodeRegex.exec(code)) {
          if (match[0].length >= fenceSize) {
            fenceSize = match[0].length + 1;
          }
        }
        var fence = repeat(fenceChar, fenceSize);
        return "\n\n" + fence + language + "\n" + code.replace(/\n$/, "") + "\n" + fence + "\n\n";
      }
    };
    rules.horizontalRule = {
      filter: "hr",
      replacement: function(content, node, options) {
        return "\n\n" + options.hr + "\n\n";
      }
    };
    rules.inlineLink = {
      filter: function(node, options) {
        return options.linkStyle === "inlined" && node.nodeName === "A" && node.getAttribute("href");
      },
      replacement: function(content, node) {
        var href = node.getAttribute("href");
        if (href) href = href.replace(/([()])/g, "\\$1");
        var title = cleanAttribute(node.getAttribute("title"));
        if (title) title = ' "' + title.replace(/"/g, '\\"') + '"';
        return "[" + content + "](" + href + title + ")";
      }
    };
    rules.referenceLink = {
      filter: function(node, options) {
        return options.linkStyle === "referenced" && node.nodeName === "A" && node.getAttribute("href");
      },
      replacement: function(content, node, options) {
        var href = node.getAttribute("href");
        var title = cleanAttribute(node.getAttribute("title"));
        if (title) title = ' "' + title + '"';
        var replacement;
        var reference;
        switch (options.linkReferenceStyle) {
          case "collapsed":
            replacement = "[" + content + "][]";
            reference = "[" + content + "]: " + href + title;
            break;
          case "shortcut":
            replacement = "[" + content + "]";
            reference = "[" + content + "]: " + href + title;
            break;
          default:
            var id = this.references.length + 1;
            replacement = "[" + content + "][" + id + "]";
            reference = "[" + id + "]: " + href + title;
        }
        this.references.push(reference);
        return replacement;
      },
      references: [],
      append: function(options) {
        var references = "";
        if (this.references.length) {
          references = "\n\n" + this.references.join("\n") + "\n\n";
          this.references = [];
        }
        return references;
      }
    };
    rules.emphasis = {
      filter: ["em", "i"],
      replacement: function(content, node, options) {
        if (!content.trim()) return "";
        return options.emDelimiter + content + options.emDelimiter;
      }
    };
    rules.strong = {
      filter: ["strong", "b"],
      replacement: function(content, node, options) {
        if (!content.trim()) return "";
        return options.strongDelimiter + content + options.strongDelimiter;
      }
    };
    rules.code = {
      filter: function(node) {
        var hasSiblings = node.previousSibling || node.nextSibling;
        var isCodeBlock = node.parentNode.nodeName === "PRE" && !hasSiblings;
        return node.nodeName === "CODE" && !isCodeBlock;
      },
      replacement: function(content) {
        if (!content) return "";
        content = content.replace(/\r?\n|\r/g, " ");
        var extraSpace = /^`|^ .*?[^ ].* $|`$/.test(content) ? " " : "";
        var delimiter = "`";
        var matches = content.match(/`+/gm) || [];
        while (matches.indexOf(delimiter) !== -1) delimiter = delimiter + "`";
        return delimiter + extraSpace + content + extraSpace + delimiter;
      }
    };
    rules.image = {
      filter: "img",
      replacement: function(content, node) {
        var alt = cleanAttribute(node.getAttribute("alt"));
        var src = node.getAttribute("src") || "";
        var title = cleanAttribute(node.getAttribute("title"));
        var titlePart = title ? ' "' + title + '"' : "";
        return src ? "![" + alt + "](" + src + titlePart + ")" : "";
      }
    };
    function cleanAttribute(attribute) {
      return attribute ? attribute.replace(/(\n+\s*)+/g, "\n") : "";
    }
    function Rules(options) {
      this.options = options;
      this._keep = [];
      this._remove = [];
      this.blankRule = {
        replacement: options.blankReplacement
      };
      this.keepReplacement = options.keepReplacement;
      this.defaultRule = {
        replacement: options.defaultReplacement
      };
      this.array = [];
      for (var key in options.rules) this.array.push(options.rules[key]);
    }
    Rules.prototype = {
      add: function(key, rule) {
        this.array.unshift(rule);
      },
      keep: function(filter) {
        this._keep.unshift({
          filter,
          replacement: this.keepReplacement
        });
      },
      remove: function(filter) {
        this._remove.unshift({
          filter,
          replacement: function() {
            return "";
          }
        });
      },
      forNode: function(node) {
        if (node.isBlank) return this.blankRule;
        var rule;
        if (rule = findRule(this.array, node, this.options)) return rule;
        if (rule = findRule(this._keep, node, this.options)) return rule;
        if (rule = findRule(this._remove, node, this.options)) return rule;
        return this.defaultRule;
      },
      forEach: function(fn) {
        for (var i = 0; i < this.array.length; i++) fn(this.array[i], i);
      }
    };
    function findRule(rules2, node, options) {
      for (var i = 0; i < rules2.length; i++) {
        var rule = rules2[i];
        if (filterValue(rule, node, options)) return rule;
      }
      return void 0;
    }
    function filterValue(rule, node, options) {
      var filter = rule.filter;
      if (typeof filter === "string") {
        if (filter === node.nodeName.toLowerCase()) return true;
      } else if (Array.isArray(filter)) {
        if (filter.indexOf(node.nodeName.toLowerCase()) > -1) return true;
      } else if (typeof filter === "function") {
        if (filter.call(rule, node, options)) return true;
      } else {
        throw new TypeError("`filter` needs to be a string, array, or function");
      }
    }
    function collapseWhitespace(options) {
      var element = options.element;
      var isBlock2 = options.isBlock;
      var isVoid2 = options.isVoid;
      var isPre = options.isPre || function(node2) {
        return node2.nodeName === "PRE";
      };
      if (!element.firstChild || isPre(element)) return;
      var prevText = null;
      var keepLeadingWs = false;
      var prev = null;
      var node = next(prev, element, isPre);
      while (node !== element) {
        if (node.nodeType === 3 || node.nodeType === 4) {
          var text = node.data.replace(/[ \r\n\t]+/g, " ");
          if ((!prevText || / $/.test(prevText.data)) && !keepLeadingWs && text[0] === " ") {
            text = text.substr(1);
          }
          if (!text) {
            node = remove(node);
            continue;
          }
          node.data = text;
          prevText = node;
        } else if (node.nodeType === 1) {
          if (isBlock2(node) || node.nodeName === "BR") {
            if (prevText) {
              prevText.data = prevText.data.replace(/ $/, "");
            }
            prevText = null;
            keepLeadingWs = false;
          } else if (isVoid2(node) || isPre(node)) {
            prevText = null;
            keepLeadingWs = true;
          } else if (prevText) {
            keepLeadingWs = false;
          }
        } else {
          node = remove(node);
          continue;
        }
        var nextNode = next(prev, node, isPre);
        prev = node;
        node = nextNode;
      }
      if (prevText) {
        prevText.data = prevText.data.replace(/ $/, "");
        if (!prevText.data) {
          remove(prevText);
        }
      }
    }
    function remove(node) {
      var next2 = node.nextSibling || node.parentNode;
      node.parentNode.removeChild(node);
      return next2;
    }
    function next(prev, current, isPre) {
      if (prev && prev.parentNode === current || isPre(current)) {
        return current.nextSibling || current.parentNode;
      }
      return current.firstChild || current.nextSibling || current.parentNode;
    }
    var root = typeof window !== "undefined" ? window : {};
    function canParseHTMLNatively() {
      var Parser = root.DOMParser;
      var canParse = false;
      try {
        if (new Parser().parseFromString("", "text/html")) {
          canParse = true;
        }
      } catch (e) {
      }
      return canParse;
    }
    function createHTMLParser() {
      var Parser = function() {
      };
      {
        if (shouldUseActiveX()) {
          Parser.prototype.parseFromString = function(string) {
            var doc = new window.ActiveXObject("htmlfile");
            doc.designMode = "on";
            doc.open();
            doc.write(string);
            doc.close();
            return doc;
          };
        } else {
          Parser.prototype.parseFromString = function(string) {
            var doc = document.implementation.createHTMLDocument("");
            doc.open();
            doc.write(string);
            doc.close();
            return doc;
          };
        }
      }
      return Parser;
    }
    function shouldUseActiveX() {
      var useActiveX = false;
      try {
        document.implementation.createHTMLDocument("").open();
      } catch (e) {
        if (root.ActiveXObject) useActiveX = true;
      }
      return useActiveX;
    }
    function RootNode(input, options) {
      var root2;
      if (typeof input === "string") {
        var doc = htmlParser().parseFromString(
          // DOM parsers arrange elements in the <head> and <body>.
          // Wrapping in a custom element ensures elements are reliably arranged in
          // a single element.
          '<x-turndown id="turndown-root">' + input + "</x-turndown>",
          "text/html"
        );
        root2 = doc.getElementById("turndown-root");
      } else {
        root2 = input.cloneNode(true);
      }
      collapseWhitespace({
        element: root2,
        isBlock,
        isVoid,
        isPre: options.preformattedCode ? isPreOrCode : null
      });
      return root2;
    }
    var _htmlParser;
    function htmlParser() {
      _htmlParser = _htmlParser || new (canParseHTMLNatively() ? root.DOMParser : createHTMLParser())();
      return _htmlParser;
    }
    function isPreOrCode(node) {
      return node.nodeName === "PRE" || node.nodeName === "CODE";
    }
    function Node2(node, options) {
      node.isBlock = isBlock(node);
      node.isCode = node.nodeName === "CODE" || node.parentNode.isCode;
      node.isBlank = isBlank(node);
      node.flankingWhitespace = flankingWhitespace(node, options);
      return node;
    }
    function isBlank(node) {
      return !isVoid(node) && !isMeaningfulWhenBlank(node) && /^\s*$/i.test(node.textContent) && !hasVoid(node) && !hasMeaningfulWhenBlank(node);
    }
    function flankingWhitespace(node, options) {
      if (node.isBlock || options.preformattedCode && node.isCode) {
        return { leading: "", trailing: "" };
      }
      var edges = edgeWhitespace(node.textContent);
      if (edges.leadingAscii && isFlankedByWhitespace("left", node, options)) {
        edges.leading = edges.leadingNonAscii;
      }
      if (edges.trailingAscii && isFlankedByWhitespace("right", node, options)) {
        edges.trailing = edges.trailingNonAscii;
      }
      return { leading: edges.leading, trailing: edges.trailing };
    }
    function edgeWhitespace(string) {
      var m = string.match(/^(([ \t\r\n]*)(\s*))(?:(?=\S)[\s\S]*\S)?((\s*?)([ \t\r\n]*))$/);
      return {
        leading: m[1],
        // whole string for whitespace-only strings
        leadingAscii: m[2],
        leadingNonAscii: m[3],
        trailing: m[4],
        // empty for whitespace-only strings
        trailingNonAscii: m[5],
        trailingAscii: m[6]
      };
    }
    function isFlankedByWhitespace(side, node, options) {
      var sibling;
      var regExp;
      var isFlanked;
      if (side === "left") {
        sibling = node.previousSibling;
        regExp = / $/;
      } else {
        sibling = node.nextSibling;
        regExp = /^ /;
      }
      if (sibling) {
        if (sibling.nodeType === 3) {
          isFlanked = regExp.test(sibling.nodeValue);
        } else if (options.preformattedCode && sibling.nodeName === "CODE") {
          isFlanked = false;
        } else if (sibling.nodeType === 1 && !isBlock(sibling)) {
          isFlanked = regExp.test(sibling.textContent);
        }
      }
      return isFlanked;
    }
    var reduce = Array.prototype.reduce;
    var escapes = [
      [/\\/g, "\\\\"],
      [/\*/g, "\\*"],
      [/^-/g, "\\-"],
      [/^\+ /g, "\\+ "],
      [/^(=+)/g, "\\$1"],
      [/^(#{1,6}) /g, "\\$1 "],
      [/`/g, "\\`"],
      [/^~~~/g, "\\~~~"],
      [/\[/g, "\\["],
      [/\]/g, "\\]"],
      [/^>/g, "\\>"],
      [/_/g, "\\_"],
      [/^(\d+)\. /g, "$1\\. "]
    ];
    function TurndownService2(options) {
      if (!(this instanceof TurndownService2)) return new TurndownService2(options);
      var defaults = {
        rules,
        headingStyle: "setext",
        hr: "* * *",
        bulletListMarker: "*",
        codeBlockStyle: "indented",
        fence: "```",
        emDelimiter: "_",
        strongDelimiter: "**",
        linkStyle: "inlined",
        linkReferenceStyle: "full",
        br: "  ",
        preformattedCode: false,
        blankReplacement: function(content, node) {
          return node.isBlock ? "\n\n" : "";
        },
        keepReplacement: function(content, node) {
          return node.isBlock ? "\n\n" + node.outerHTML + "\n\n" : node.outerHTML;
        },
        defaultReplacement: function(content, node) {
          return node.isBlock ? "\n\n" + content + "\n\n" : content;
        }
      };
      this.options = extend({}, defaults, options);
      this.rules = new Rules(this.options);
    }
    TurndownService2.prototype = {
      /**
       * The entry point for converting a string or DOM node to Markdown
       * @public
       * @param {String|HTMLElement} input The string or DOM node to convert
       * @returns A Markdown representation of the input
       * @type String
       */
      turndown: function(input) {
        if (!canConvert(input)) {
          throw new TypeError(
            input + " is not a string, or an element/document/fragment node."
          );
        }
        if (input === "") return "";
        var output = process.call(this, new RootNode(input, this.options));
        return postProcess.call(this, output);
      },
      /**
       * Add one or more plugins
       * @public
       * @param {Function|Array} plugin The plugin or array of plugins to add
       * @returns The Turndown instance for chaining
       * @type Object
       */
      use: function(plugin) {
        if (Array.isArray(plugin)) {
          for (var i = 0; i < plugin.length; i++) this.use(plugin[i]);
        } else if (typeof plugin === "function") {
          plugin(this);
        } else {
          throw new TypeError("plugin must be a Function or an Array of Functions");
        }
        return this;
      },
      /**
       * Adds a rule
       * @public
       * @param {String} key The unique key of the rule
       * @param {Object} rule The rule
       * @returns The Turndown instance for chaining
       * @type Object
       */
      addRule: function(key, rule) {
        this.rules.add(key, rule);
        return this;
      },
      /**
       * Keep a node (as HTML) that matches the filter
       * @public
       * @param {String|Array|Function} filter The unique key of the rule
       * @returns The Turndown instance for chaining
       * @type Object
       */
      keep: function(filter) {
        this.rules.keep(filter);
        return this;
      },
      /**
       * Remove a node that matches the filter
       * @public
       * @param {String|Array|Function} filter The unique key of the rule
       * @returns The Turndown instance for chaining
       * @type Object
       */
      remove: function(filter) {
        this.rules.remove(filter);
        return this;
      },
      /**
       * Escapes Markdown syntax
       * @public
       * @param {String} string The string to escape
       * @returns A string with Markdown syntax escaped
       * @type String
       */
      escape: function(string) {
        return escapes.reduce(function(accumulator, escape) {
          return accumulator.replace(escape[0], escape[1]);
        }, string);
      }
    };
    function process(parentNode) {
      var self = this;
      return reduce.call(parentNode.childNodes, function(output, node) {
        node = new Node2(node, self.options);
        var replacement = "";
        if (node.nodeType === 3) {
          replacement = node.isCode ? node.nodeValue : self.escape(node.nodeValue);
        } else if (node.nodeType === 1) {
          replacement = replacementForNode.call(self, node);
        }
        return join(output, replacement);
      }, "");
    }
    function postProcess(output) {
      var self = this;
      this.rules.forEach(function(rule) {
        if (typeof rule.append === "function") {
          output = join(output, rule.append(self.options));
        }
      });
      return output.replace(/^[\t\r\n]+/, "").replace(/[\t\r\n\s]+$/, "");
    }
    function replacementForNode(node) {
      var rule = this.rules.forNode(node);
      var content = process.call(this, node);
      var whitespace = node.flankingWhitespace;
      if (whitespace.leading || whitespace.trailing) content = content.trim();
      return whitespace.leading + rule.replacement(content, node, this.options) + whitespace.trailing;
    }
    function join(output, replacement) {
      var s1 = trimTrailingNewlines(output);
      var s2 = trimLeadingNewlines(replacement);
      var nls = Math.max(output.length - s1.length, replacement.length - s2.length);
      var separator = "\n\n".substring(0, nls);
      return s1 + separator + s2;
    }
    function canConvert(input) {
      return input != null && (typeof input === "string" || input.nodeType && (input.nodeType === 1 || input.nodeType === 9 || input.nodeType === 11));
    }
    return TurndownService2;
  })();
  if (typeof window !== "undefined") {
    window.TurndownService = TurndownService;
  }
  var turndown_default = TurndownService;

  // src/ai-chat-export/src/content/utils/html-to-markdown.js
  function contentsOf(element) {
    const contents = document.createElement("div");
    contents.append(...element.cloneNode(true).childNodes);
    return contents;
  }
  function convertToMarkdown(htmlContent, options = {}) {
    const turndownService = new turndown_default({
      headingStyle: "atx",
      // Use # for headings (not underline style)
      hr: "* * *",
      // Horizontal rules
      bulletListMarker: "*",
      // Use * for bullet lists
      codeBlockStyle: "fenced",
      // Use ``` for code blocks
      fence: "```",
      // Code block fence characters
      emDelimiter: "*",
      // Use * for emphasis
      strongDelimiter: "**",
      // Use ** for strong
      linkStyle: "inlined",
      // [text](url) format
      linkReferenceStyle: "full",
      // Full reference style for links
      ...options
    });
    const escapeText = turndownService.escape;
    turndownService.escape = (text) => text.split(/(\$\$[^$]+\$\$|\$[^\s$](?:[^$\n]*[^\s$])?\$(?!\d))/).map((part, index) => index % 2 ? part : escapeText(part)).join("");
    turndownService.keep(["think"]);
    turndownService.addRule("lineBreak", {
      filter: ["br"],
      replacement: () => "  \n"
    });
    turndownService.addRule("qwenCodeBlock", {
      filter: function(node) {
        return node.nodeName === "PRE" && node.classList.contains("qwen-markdown-code");
      },
      replacement: function(content, node) {
        let language = "";
        const headerDiv = node.querySelector(".qwen-markdown-code-header div");
        if (headerDiv) {
          language = headerDiv.textContent.trim();
        }
        const viewLines = node.querySelectorAll(".view-line");
        const codeLines = [];
        viewLines.forEach((line) => {
          let lineText = "";
          const spans = line.querySelectorAll("span");
          spans.forEach((span) => {
            const text = span.textContent.replace(/\u00A0/g, " ");
            lineText += text;
          });
          codeLines.push(lineText);
        });
        const code = codeLines.join("\n");
        if (!code.trim()) return "";
        return "\n```" + language + "\n" + code + "\n```\n";
      }
    });
    turndownService.addRule("tables", {
      filter: "table",
      replacement: function(content, node) {
        const rows = Array.from(node.querySelectorAll("tr"));
        if (rows.length === 0) return content;
        const cellTurndown = new turndown_default({
          emDelimiter: "*",
          strongDelimiter: "**"
        });
        cellTurndown.addRule("lineBreak", {
          filter: ["br"],
          replacement: () => "<br>"
        });
        let markdown = "\n";
        rows.forEach((row, rowIndex) => {
          const cells = Array.from(row.querySelectorAll("th, td"));
          const cellContents = cells.map((cell) => {
            let cellMarkdown = cellTurndown.turndown(contentsOf(cell));
            return cellMarkdown.trim().replace(/\n/g, "<br>");
          });
          markdown += "| " + cellContents.join(" | ") + " |\n";
          if (rowIndex === 0) {
            markdown += "| " + cells.map(() => "---").join(" | ") + " |\n";
          }
        });
        return markdown + "\n";
      }
    });
    let source;
    if (typeof htmlContent === "string") {
      source = htmlContent;
    } else if (htmlContent instanceof HTMLElement) {
      const clone = htmlContent.cloneNode(true);
      clone.querySelectorAll(".katex-display").forEach((el) => {
        const annotation = el.querySelector('annotation[encoding="application/x-tex"]');
        if (annotation) {
          const latex = annotation.textContent.trim();
          const textNode = clone.ownerDocument.createTextNode(`

$$${latex}$$

`);
          el.parentNode.replaceChild(textNode, el);
        } else {
          const textNode = clone.ownerDocument.createTextNode(`

$$${el.textContent.trim()}$$

`);
          el.parentNode.replaceChild(textNode, el);
        }
      });
      clone.querySelectorAll(".katex").forEach((el) => {
        if (!el.parentNode) return;
        const annotation = el.querySelector('annotation[encoding="application/x-tex"]');
        if (annotation) {
          const latex = annotation.textContent.trim();
          const textNode = clone.ownerDocument.createTextNode(`$${latex}$`);
          el.parentNode.replaceChild(textNode, el);
        } else {
          const textNode = clone.ownerDocument.createTextNode(`$${el.textContent.trim()}$`);
          el.parentNode.replaceChild(textNode, el);
        }
      });
      clone.querySelectorAll("[data-math]").forEach((el) => {
        if (!el.parentNode) return;
        const latex = el.getAttribute("data-math");
        const isBlock = el.classList.contains("math-block") || el.tagName === "DIV";
        const replacementText = isBlock ? `

$$${latex}$$

` : `$${latex}$`;
        const textNode = clone.ownerDocument.createTextNode(replacementText);
        el.parentNode.replaceChild(textNode, el);
      });
      clone.querySelectorAll("[data-xpm-latex]").forEach((el) => {
        const copyRoot = el.closest("[data-xpm-copy-root]");
        if (!copyRoot) return;
        const container = el.closest(".cPGBZb") || copyRoot;
        if (!container.parentNode) return;
        const latex = el.getAttribute("data-xpm-latex");
        let isBlock = false;
        const parent = container.parentNode;
        if (parent) {
          const parentText = parent.textContent.replace(container.textContent, "").trim();
          isBlock = parentText === "";
        }
        const replacementText = isBlock ? `

$$${latex}$$

` : `$${latex}$`;
        const textNode = clone.ownerDocument.createTextNode(replacementText);
        container.parentNode.replaceChild(textNode, container);
      });
      clone.querySelectorAll("pre").forEach((pre) => {
        const container = pre.closest(".pHpOfb") || pre.parentElement?.parentElement;
        if (container) {
          const langEl = container.querySelector(".vVRw1d") || container.firstElementChild?.firstElementChild;
          if (langEl && langEl !== pre) {
            const language = langEl.textContent.trim().toLowerCase();
            const code = pre.querySelector("code");
            if (code) {
              code.className = `language-${language}`;
            }
            langEl.remove();
          }
        }
      });
      clone.querySelectorAll("*").forEach((el) => {
        if (el.textContent.trim() === "Use code with caution.") {
          el.remove();
        }
      });
      const noiseSelectors = [
        "button:not(.qwen-markdown-code *)",
        ".copy-button",
        '[role="button"]:not(.qwen-markdown-code *)',
        ".sr-only",
        "svg:not(.qwen-markdown-code *)",
        ".icon:not(.qwen-markdown-code *)",
        '[aria-hidden="true"]:not(.qwen-markdown-code *)'
      ];
      noiseSelectors.forEach((selector) => {
        clone.querySelectorAll(selector).forEach((el) => el.remove());
      });
      source = contentsOf(clone);
    } else {
      console.warn("Invalid input to convertToMarkdown:", htmlContent);
      return "";
    }
    try {
      const markdown = turndownService.turndown(source);
      return markdown.trim();
    } catch (error) {
      console.error("Error converting HTML to markdown:", error);
      const contents = typeof source === "string" ? new DOMParser().parseFromString(source, "text/html").body : source;
      return contents.textContent || "";
    }
  }

  // src/ai-chat-export/src/content/parsers/chatgpt_scroll_collector.js
  var TURN_SELECTOR = 'section[data-testid^="conversation-turn-"]';
  var DEFAULT_RENDER_WAIT_MS = 160;
  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function isScrollable(element) {
    return element && element.scrollHeight > element.clientHeight + 80;
  }
  function messageKey(message) {
    if (message.key) return message.key;
    return `${message.role}:${message.content.replace(/\s+/g, " ").trim()}`;
  }
  function publicMessage(message) {
    return {
      role: message.role,
      content: message.content
    };
  }
  function getConversationTurnIndex(turn) {
    const testId = turn.getAttribute("data-testid") || "";
    const match = testId.match(/^conversation-turn-(\d+)$/);
    return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
  }
  function getConversationTurns(doc = document) {
    return Array.from(doc.querySelectorAll(TURN_SELECTOR)).sort((a, b) => {
      return getConversationTurnIndex(a) - getConversationTurnIndex(b);
    });
  }
  function findChatGPTScrollRoot(turns, doc = document) {
    const firstTurn = turns.find(Boolean);
    let current = firstTurn?.parentElement || null;
    while (current) {
      if (isScrollable(current)) return current;
      current = current.parentElement;
    }
    const main = doc.querySelector("main");
    if (isScrollable(main)) return main;
    return doc.scrollingElement || doc.documentElement || doc.body;
  }
  async function collectMountedTurnMessages({
    turns,
    scrollRoot,
    extractMessage,
    waitForRender = delay,
    renderWaitMs = DEFAULT_RENDER_WAIT_MS,
    renderAttempts = 4
  }) {
    const originalTop = scrollRoot?.scrollTop;
    const seen = /* @__PURE__ */ new Set();
    const messages = [];
    const orderedTurns = [...turns].sort((a, b) => {
      return getConversationTurnIndex(a) - getConversationTurnIndex(b);
    });
    try {
      for (const turn of orderedTurns) {
        turn.scrollIntoView({ block: "center" });
        let message = null;
        for (let attempt = 0; attempt < renderAttempts; attempt += 1) {
          await waitForRender(renderWaitMs);
          message = extractMessage(turn);
          if (message?.content) break;
        }
        if (!message?.content) continue;
        const key = messageKey(message);
        if (seen.has(key)) continue;
        seen.add(key);
        messages.push(publicMessage(message));
      }
    } finally {
      if (scrollRoot && Number.isFinite(originalTop)) {
        scrollRoot.scrollTop = originalTop;
      }
    }
    return messages;
  }

  // src/ai-chat-export/src/content/parsers/chatgpt.js
  var ChatGPTParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("chatgpt.com");
    }
    getRoleElement(container) {
      if (container.matches?.("[data-message-author-role]")) return container;
      return container.querySelector?.("[data-message-author-role]") || null;
    }
    getRoleElements(container) {
      if (container.matches?.("[data-message-author-role]")) return [container];
      return Array.from(container.querySelectorAll?.("[data-message-author-role]") || []);
    }
    getMessageRole(container, roleElement) {
      const roleAttr = roleElement?.getAttribute("data-message-author-role");
      if (roleAttr) return roleAttr === "user" ? "User" : "ChatGPT";
      const text = container.innerText || "";
      if (text.startsWith("You\n") || text.includes("\nYou\n")) return "User";
      return "ChatGPT";
    }
    getContentElement(container, roleElement) {
      if (roleElement?.getAttribute("data-message-author-role") === "user") {
        return roleElement;
      }
      const selectors = [".markdown", ".prose", ".whitespace-pre-wrap"];
      for (const selector of selectors) {
        const contentElement = container.querySelector?.(selector);
        if (contentElement) return contentElement;
      }
      return roleElement || (container.matches?.("article") ? container : null);
    }
    getContentElements(container, roleElements) {
      const contentElements = [];
      roleElements.forEach((roleElement) => {
        const contentElement = this.getContentElement(roleElement, roleElement);
        if (contentElement) contentElements.push(contentElement);
      });
      if (contentElements.length > 0) return contentElements;
      const fallback = this.getContentElement(container, roleElements[0]);
      return fallback ? [fallback] : [];
    }
    cleanContent(content) {
      return content.replace(/^Show moreShow less$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
    }
    getMessageKey(container, roleElement, role, content) {
      const idElement = roleElement?.closest?.("[data-message-id]") || container.querySelector?.("[data-message-id]");
      const messageId = idElement?.getAttribute("data-message-id");
      if (messageId) return messageId;
      const turnId = container.getAttribute?.("data-testid");
      if (turnId) return `${turnId}:${role}`;
      return `${role}:${content.replace(/\s+/g, " ").trim()}`;
    }
    extractAttachments(container) {
      const attachments = [];
      const rawContent = container.textContent || container.innerText || "";
      const filePatterns = [
        /([a-zA-Z0-9_-]+\.tex)/g,
        /([a-zA-Z0-9_-]+\.txt)/g,
        /([a-zA-Z0-9_-]+\.md)/g,
        /([a-zA-Z0-9_-]+\.pdf)/g,
        /([a-zA-Z0-9_-]+\.doc)/g
      ];
      const foundFiles = /* @__PURE__ */ new Set();
      filePatterns.forEach((pattern) => {
        const matches = rawContent.match(pattern);
        if (matches) matches.forEach((match) => foundFiles.add(match));
      });
      foundFiles.forEach((fileName) => {
        const fileExt = fileName.substring(fileName.lastIndexOf(".") + 1).toLowerCase();
        const typeMap = {
          tex: "LaTeX",
          txt: "Text",
          md: "Markdown",
          pdf: "PDF",
          doc: "Document",
          docx: "Document"
        };
        attachments.push({ name: fileName, type: typeMap[fileExt] || "File" });
      });
      return attachments;
    }
    extractImages(container) {
      const seenSrcs = /* @__PURE__ */ new Set();
      const capturedImages = [];
      container.querySelectorAll?.("img").forEach((img) => {
        const src = img.getAttribute("src");
        const alt = img.getAttribute("alt") || "Image";
        const isContentImage = src?.includes("backend-api") || src?.includes("files") || src?.startsWith("blob:") || alt.includes("Uploaded") || alt.includes("Generated");
        if (src && !seenSrcs.has(src) && isContentImage) {
          seenSrcs.add(src);
          capturedImages.push(`![${alt}](${src})`);
        }
      });
      return capturedImages;
    }
    appendAttachments(content, attachments, capturedImages) {
      const attachmentLines = [];
      const groupedAttachments = {};
      attachments.forEach((attachment) => {
        groupedAttachments[attachment.type] ||= [];
        groupedAttachments[attachment.type].push(attachment.name);
      });
      Object.entries(groupedAttachments).forEach(([type, files]) => {
        attachmentLines.push(`**${type} Files:**`);
        files.forEach((file) => attachmentLines.push(`- ${file}`));
        attachmentLines.push("");
      });
      if (capturedImages.length > 0) {
        if (attachmentLines.length > 0) attachmentLines.push("");
        attachmentLines.push("**Images:**");
        capturedImages.forEach((image) => attachmentLines.push(`- ${image}`));
      }
      if (attachmentLines.length === 0) return content;
      return `${content}

**Attachments & Images:**
${attachmentLines.join("\n")}`;
    }
    convertContentElement(contentElement) {
      return convertToMarkdown(contentElement);
    }
    extractMessage(container) {
      const roleElements = this.getRoleElements(container);
      const roleElement = roleElements[0] || this.getRoleElement(container);
      const contentElements = this.getContentElements(container, roleElements);
      if (contentElements.length === 0) return null;
      const role = this.getMessageRole(container, roleElement);
      const noiseSelectors = [".flex.gap-2", "button", ".sr-only", '[role="button"]'];
      const contentParts = contentElements.map((contentElement) => {
        const clone = contentElement.cloneNode(true);
        noiseSelectors.forEach((selector) => {
          clone.querySelectorAll(selector).forEach((node) => node.remove());
        });
        return this.cleanContent(this.convertContentElement(clone));
      }).filter(Boolean);
      let content = contentParts.join("\n\n");
      content = this.appendAttachments(
        content,
        this.extractAttachments(container),
        this.extractImages(container)
      );
      if (!content) return null;
      return {
        role,
        content,
        key: this.getMessageKey(container, roleElement, role, content)
      };
    }
    extractMountedMessages() {
      const articles = Array.from(document.querySelectorAll("article"));
      const containers = articles.length > 0 ? articles : Array.from(document.querySelectorAll("[data-message-author-role]"));
      return containers.map((container) => this.extractMessage(container)).filter(Boolean).map(({ role, content }) => ({ role, content }));
    }
    async extractAllConversationTurns() {
      const turns = getConversationTurns(document);
      if (turns.length === 0) return [];
      return collectMountedTurnMessages({
        turns,
        scrollRoot: findChatGPTScrollRoot(turns, document),
        extractMessage: (turn) => this.extractMessage(turn)
      });
    }
    async parse(options = {}) {
      const title = document.title || "ChatGPT Session";
      const messages = [];
      const iframes = document.querySelectorAll('iframe[src*="oaiusercontent.com"]');
      if (iframes.length > 0) {
        console.log("Detected iframe-based content, attempting extraction...");
        let extractedContent = "";
        try {
          if (window.conversationData || window.chatData) {
            extractedContent = JSON.stringify(window.conversationData || window.chatData);
          }
        } catch (e) {
          console.log("Global data access failed:", e);
        }
        if (!extractedContent) {
          const hiddenSelectors = [
            "[data-conversation]",
            "[data-messages]",
            ".conversation-data",
            ".chat-transcript",
            "pre[data-conversation]"
          ];
          for (const selector of hiddenSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent) {
              extractedContent = element.textContent;
              break;
            }
          }
        }
        if (!extractedContent) {
          const mainContent = document.querySelector("main") || document.querySelector('[role="main"]') || document.querySelector(".conversation") || document.body;
          if (mainContent) {
            const textContent = mainContent.textContent || mainContent.innerText;
            if (textContent && textContent.trim()) {
              const lines = textContent.split("\n").filter((line) => line.trim());
              const conversationLines = lines.filter(
                (line) => line.length > 20 && // Substantial content
                !line.includes("ChatGPT") && !line.includes("Regenerate") && !line.includes("Copy code") && !line.includes("Continue") && !line.includes("Share") && !line.includes("Thumb") && !line.includes("New chat") && !line.includes("Menu") && !line.includes("Settings") && !line.includes("History")
              );
              if (conversationLines.length > 0) {
                extractedContent = conversationLines.join("\n\n");
              }
            }
          }
        }
        if (!extractedContent) {
          const allText = document.body.textContent || document.body.innerText;
          if (allText && allText.trim().length > 100) {
            extractedContent = allText.trim();
          }
        }
        if (extractedContent) {
          const lines = extractedContent.split("\n").filter((line) => line.trim());
          lines.forEach((line) => {
            if (line.length > 10) {
              if (line.length < 200 || line.includes("?") || line.includes("write") || line.includes("tell")) {
                messages.push({
                  role: "User",
                  content: line.trim()
                });
              } else {
                messages.push({
                  role: "ChatGPT",
                  content: line.trim()
                });
              }
            }
          });
        }
        if (messages.length > 0) {
          messages.push({
            role: "ChatGPT",
            content: "*Note: Content extracted from iframe-based ChatGPT interface. Some formatting may be lost.*"
          });
        } else {
          messages.push({
            role: "ChatGPT",
            content: "*Note: ChatGPT is using iframe-based content that cannot be accessed by browser extensions. Please try exporting from a standard ChatGPT conversation.*"
          });
        }
        return { title, messages };
      }
      const fullExport = options.full !== false;
      const extractedMessages = fullExport ? await this.extractAllConversationTurns() : this.extractMountedMessages();
      messages.push(
        ...extractedMessages.length > 0 ? extractedMessages : this.extractMountedMessages()
      );
      const metadata = {
        Source: "ChatGPT",
        Date: (/* @__PURE__ */ new Date()).toLocaleString(),
        Link: window.location.href,
        Model: document.querySelector('[data-testid="model-selector-dropdown"]')?.innerText || "ChatGPT"
      };
      return { title, messages, metadata };
    }
  };

  // src/ai-chat-export/src/content/parsers/gemini.js
  var GeminiParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("gemini.google.com");
    }
    async parse() {
      console.log("[Gemini Parser] ========== STARTING PARSE() ==========");
      try {
        let title = "";
        console.log("[Gemini Parser] Strategy 1: Looking for Deep Research title patterns...");
        const deepResearchTitle = document.querySelector(
          'h1, .title, .conversation-title, [data-testid="title"]'
        );
        if (deepResearchTitle) {
          const text = deepResearchTitle.innerText.trim();
          console.log("[Gemini Parser] Found potential title:", text);
          if (text.length > 5 && !text.includes("Gemini") && !text.includes("Help") && !text.includes("Settings")) {
            title = text;
            console.log("[Gemini Parser] Title set from Strategy 1:", title);
          }
        }
        if (!title) {
          console.log("[Gemini Parser] Strategy 2: Looking for title in page content...");
          const contentTitles = document.querySelectorAll(
            "main h1, main h2, article h1, article h2, .content h1, .content h2"
          );
          console.log("[Gemini Parser] Found content titles:", contentTitles.length);
          for (const el of contentTitles) {
            const text = el.innerText.trim();
            if (text.length > 5 && !text.includes("Gemini") && !text.includes("Help") && !text.includes("Settings") && !text.includes("Prompt:") && !text.includes("Response:")) {
              title = text;
              console.log("[Gemini Parser] Title set from Strategy 2:", title);
              break;
            }
          }
        }
        if (!title) {
          console.log("[Gemini Parser] Strategy 3: Looking for title in top bar/sidebar...");
          const possibleHeaders = document.querySelectorAll(
            'h1, button[aria-haspopup="true"], button[aria-expanded]'
          );
          console.log("[Gemini Parser] Found possible headers:", possibleHeaders.length);
          for (const el of possibleHeaders) {
            const text = el.innerText.trim();
            if (text.length > 5 && !text.includes("Gemini") && !text.includes("Help") && !text.includes("Settings")) {
              const rect = el.getBoundingClientRect();
              if (rect.top < 100 && rect.left > 50) {
                title = text;
                console.log("[Gemini Parser] Title set from Strategy 3:", title);
                break;
              }
            }
          }
        }
        if (!title) {
          console.log("[Gemini Parser] Strategy 4: Looking for active navigation...");
          const activeNav = document.querySelector('a[aria-current="page"], .selected');
          if (activeNav) title = activeNav.innerText;
        }
        if (!title) {
          console.log("[Gemini Parser] Strategy 5: Using document.title...");
          title = document.title.replace(/Google/g, "").replace(/Gemini/g, "").replace(/- /g, "").trim();
        }
        if (!title || title.length < 2) {
          title = "Gemini Conversation";
        }
        console.log("[Gemini Parser] Final title:", title);
        const messages = [];
        const seenTexts = /* @__PURE__ */ new Set();
        console.log("[Gemini Parser] Starting content extraction...");
        let extractionAttempted = false;
        console.log("[Gemini Parser] Strategy 1: Looking for conversation containers...");
        const conversationContainers = document.querySelectorAll(".conversation-container");
        console.log("[Gemini Parser] Found conversation containers:", conversationContainers.length);
        if (conversationContainers.length > 0) {
          console.log("[Gemini Parser] Processing conversation containers...");
          extractionAttempted = true;
          conversationContainers.forEach((container) => {
            console.log("[Gemini Parser] Processing conversation container...");
            const userQuery = container.querySelector("user-query");
            if (userQuery) {
              console.log("[Gemini Parser] Found user query...");
              const queryText = userQuery.querySelector(".query-text");
              if (queryText) {
                console.log("[Gemini Parser] Found query text...");
                const clone = queryText.cloneNode(true);
                clone.querySelectorAll('.cdk-visually-hidden, [class*="screen-reader"]').forEach((el) => el.remove());
                const userText = clone.innerText.trim();
                if (userText && !seenTexts.has(userText)) {
                  seenTexts.add(userText);
                  messages.push({
                    role: "User",
                    content: userText
                  });
                  console.log(
                    "[Gemini Parser] Added user message:",
                    userText.substring(0, 50) + "..."
                  );
                }
              }
            }
            const modelResponse = container.querySelector("model-response");
            if (modelResponse) {
              console.log("[Gemini Parser] Found model response...");
              const messageContent = modelResponse.querySelector("message-content");
              if (messageContent) {
                console.log("[Gemini Parser] Found message content...");
                const markdownDiv = messageContent.querySelector(
                  ".markdown.markdown-main-panel, .markdown"
                );
                if (markdownDiv) {
                  console.log("[Gemini Parser] Found markdown div...");
                  const clone = markdownDiv.cloneNode(true);
                  clone.querySelectorAll(
                    "button, .thoughts-container, .thoughts-wrapper, model-thoughts, .table-footer, .hide-from-message-actions"
                  ).forEach((el) => el.remove());
                  clone.querySelectorAll("response-element").forEach((el) => {
                    while (el.firstChild) {
                      el.parentNode.insertBefore(el.firstChild, el);
                    }
                    el.remove();
                  });
                  const text = convertToMarkdown(clone);
                  console.log("[Gemini Parser] Converted to markdown, length:", text.length);
                  console.log("[Gemini Parser] Full markdown content:");
                  console.log(text);
                  console.log("[Gemini Parser] End of markdown content");
                  if (text && text.trim() && !seenTexts.has(text.trim())) {
                    seenTexts.add(text.trim());
                    messages.push({
                      role: "Model",
                      content: text.trim()
                    });
                    console.log(
                      "[Gemini Parser] Added model message:",
                      text.substring(0, 50) + "..."
                    );
                  }
                } else {
                  console.log(
                    "[Gemini Parser] No markdown div found, trying comprehensive content extraction..."
                  );
                  const nestedSelectors = [
                    'div[class*="content"]',
                    'div[class*="research"]',
                    'div[class*="report"]',
                    'div[class*="analysis"]',
                    'div[class*="section"]',
                    'div[class*="paragraph"]',
                    "p",
                    "article",
                    "section"
                  ];
                  let foundContent = false;
                  for (const selector of nestedSelectors) {
                    const nestedElements = messageContent.querySelectorAll(selector);
                    console.log(
                      "[Gemini Parser] Looking for nested elements with selector:",
                      selector,
                      "found:",
                      nestedElements.length
                    );
                    nestedElements.forEach((element) => {
                      const text = element.innerText.trim();
                      if (text.length > 100) {
                        console.log("[Gemini Parser] Found nested content, length:", text.length);
                        console.log(
                          "[Gemini Parser] Nested content preview:",
                          text.substring(0, 200) + "..."
                        );
                        const isDeepResearch = text.includes("research") || text.includes("analysis") || text.includes("findings") || text.includes("cost") || text.includes("sweetener") || text.includes("projection") || text.includes("historical") || text.includes("economic") || text.includes("market") || text.includes("price") || text.includes("industry");
                        console.log("[Gemini Parser] Is Deep Research content:", isDeepResearch);
                        if (!seenTexts.has(text)) {
                          seenTexts.add(text);
                          messages.push({
                            role: "Model",
                            content: text
                          });
                          console.log(
                            "[Gemini Parser] Added nested content, Deep Research:",
                            isDeepResearch
                          );
                          foundContent = true;
                        }
                      }
                    });
                    if (foundContent) break;
                  }
                  if (!foundContent) {
                    console.log("[Gemini Parser] Trying parent/sibling element extraction...");
                    const parentContainer = modelResponse.parentElement;
                    if (parentContainer) {
                      const siblings = parentContainer.children;
                      console.log("[Gemini Parser] Checking siblings, count:", siblings.length);
                      Array.from(siblings).forEach((sibling) => {
                        if (sibling !== modelResponse) {
                          const text = sibling.innerText.trim();
                          if (text.length > 200) {
                            console.log(
                              "[Gemini Parser] Found sibling content, length:",
                              text.length
                            );
                            console.log(
                              "[Gemini Parser] Sibling content preview:",
                              text.substring(0, 200) + "..."
                            );
                            if (!seenTexts.has(text)) {
                              seenTexts.add(text);
                              messages.push({
                                role: "Model",
                                content: text
                              });
                              console.log("[Gemini Parser] Added sibling content");
                              foundContent = true;
                            }
                          }
                        }
                      });
                    }
                  }
                  if (!foundContent) {
                    console.log("[Gemini Parser] Trying full container content extraction...");
                    const containerText = container.innerText.trim();
                    console.log("[Gemini Parser] Full container text length:", containerText.length);
                    if (containerText.length > 500) {
                      console.log(
                        "[Gemini Parser] Full container content preview:",
                        containerText.substring(0, 200) + "..."
                      );
                      if (!seenTexts.has(containerText)) {
                        seenTexts.add(containerText);
                        messages.push({
                          role: "Model",
                          content: containerText
                        });
                        console.log("[Gemini Parser] Added full container content");
                        foundContent = true;
                      }
                    }
                  }
                  if (!foundContent) {
                    const allText = messageContent.innerText.trim();
                    console.log("[Gemini Parser] Last resort text length:", allText.length);
                    console.log(
                      "[Gemini Parser] Last resort text preview:",
                      allText.substring(0, 200) + "..."
                    );
                    if (allText && allText.length > 50) {
                      const isDeepResearch = allText.includes("research") || allText.includes("analysis") || allText.includes("findings") || allText.includes("cost") || allText.includes("sweetener") || allText.includes("projection") || allText.includes("historical");
                      console.log("[Gemini Parser] Is Deep Research content:", isDeepResearch);
                      if (!seenTexts.has(allText)) {
                        seenTexts.add(allText);
                        messages.push({
                          role: "Model",
                          content: allText
                        });
                        console.log(
                          "[Gemini Parser] Added last resort model message, Deep Research:",
                          isDeepResearch
                        );
                      }
                    }
                  }
                }
              } else {
                console.log(
                  "[Gemini Parser] No message-content found, trying direct model-response text..."
                );
                const directText = modelResponse.innerText.trim();
                console.log("[Gemini Parser] Direct model response text length:", directText.length);
                if (directText && directText.length > 50) {
                  const isDeepResearch = directText.includes("research") || directText.includes("analysis") || directText.includes("findings") || directText.includes("cost") || directText.includes("sweetener") || directText.includes("projection") || directText.includes("historical");
                  console.log("[Gemini Parser] Direct text is Deep Research:", isDeepResearch);
                  if (!seenTexts.has(directText)) {
                    seenTexts.add(directText);
                    messages.push({
                      role: "Model",
                      content: directText
                    });
                    console.log(
                      "[Gemini Parser] Added direct model message, Deep Research:",
                      isDeepResearch
                    );
                  }
                }
              }
            }
          });
        }
        if (!extractionAttempted) {
          console.log(
            "[Gemini Parser] Strategy 2: No conversation containers found, trying Deep Research panel..."
          );
          extractionAttempted = true;
          console.log("[Gemini Parser] Looking for deep-research-immersive-panel...");
          const deepResearchPanel = document.querySelector("deep-research-immersive-panel");
          console.log("[Gemini Parser] Deep Research panel found:", !!deepResearchPanel);
          if (deepResearchPanel) {
            console.log("[Gemini Parser] Processing Deep Research panel...");
            const panelTitle = deepResearchPanel.querySelector(".title-text, h2, h1");
            if (panelTitle && !title) {
              const titleText = panelTitle.innerText.trim();
              console.log("[Gemini Parser] Found panel title:", titleText);
              if (titleText.length > 5 && !titleText.includes("Gemini")) {
                title = titleText;
                console.log("[Gemini Parser] Title updated from panel:", title);
              }
            }
            console.log("[Gemini Parser] Calling extractDeepResearchPanelContent...");
            const panelContent = this.extractDeepResearchPanelContent(deepResearchPanel);
            console.log("[Gemini Parser] Panel content extracted, sections:", panelContent.length);
            if (panelContent.length > 0) {
              panelContent.forEach((section) => {
                if (section.content && !seenTexts.has(section.content)) {
                  seenTexts.add(section.content);
                  messages.push({
                    role: section.role,
                    content: section.content
                  });
                  console.log(
                    "[Gemini Parser] Added panel section, role:",
                    section.role,
                    "length:",
                    section.content.length
                  );
                }
              });
            } else {
              console.log("[Gemini Parser] No panel content found, trying fallback...");
            }
          } else {
            console.log("[Gemini Parser] No Deep Research panel found");
          }
          if (messages.length === 0) {
            console.log("[Gemini Parser] Strategy 3: Trying fallback content extraction...");
            const contentSelectors = [
              "main",
              "article",
              ".content",
              ".main-content",
              '[role="main"]',
              ".conversation-content",
              ".chat-content",
              ".message-content"
            ];
            let contentFound = false;
            for (const selector of contentSelectors) {
              console.log("[Gemini Parser] Trying selector:", selector);
              const contentElement = document.querySelector(selector);
              if (contentElement) {
                console.log("[Gemini Parser] Found content element:", !!contentElement);
                const textContent = contentElement.innerText.trim();
                console.log("[Gemini Parser] Text content length:", textContent.length);
                if (textContent && textContent.length > 100) {
                  const sections = this.extractDeepResearchSections(contentElement);
                  console.log("[Gemini Parser] Extracted sections:", sections.length);
                  if (sections.length > 0) {
                    sections.forEach((section) => {
                      if (section.content && !seenTexts.has(section.content)) {
                        seenTexts.add(section.content);
                        messages.push({
                          role: section.role,
                          content: section.content
                        });
                        console.log("[Gemini Parser] Added fallback section, role:", section.role);
                      }
                    });
                    contentFound = true;
                    break;
                  } else {
                    console.log("[Gemini Parser] Treating whole content as response...");
                    const markdown = convertToMarkdown(contentElement);
                    if (markdown && markdown.trim() && !seenTexts.has(markdown.trim())) {
                      seenTexts.add(markdown.trim());
                      messages.push({
                        role: "Model",
                        content: markdown.trim()
                      });
                      console.log("[Gemini Parser] Added fallback message");
                      contentFound = true;
                      break;
                    }
                  }
                }
              }
            }
            if (!contentFound) {
              console.log("[Gemini Parser] Strategy 4: Final fallback - extracting body content...");
              const bodyContent = document.body.innerText.trim();
              console.log("[Gemini Parser] Body content length:", bodyContent.length);
              if (bodyContent && bodyContent.length > 200) {
                const sections = this.extractDeepResearchSections(document.body);
                console.log("[Gemini Parser] Body sections extracted:", sections.length);
                if (sections.length > 0) {
                  sections.forEach((section) => {
                    if (section.content && !seenTexts.has(section.content)) {
                      seenTexts.add(section.content);
                      messages.push({
                        role: section.role,
                        content: section.content
                      });
                      console.log("[Gemini Parser] Added body section, role:", section.role);
                    }
                  });
                } else {
                  console.log("[Gemini Parser] Last resort - treating as single response...");
                  messages.push({
                    role: "Model",
                    content: bodyContent
                  });
                  console.log("[Gemini Parser] Added last resort message");
                }
              }
            }
          }
        }
        console.log("[Gemini Parser] Total messages extracted:", messages.length);
        console.log("[Gemini Parser] ========== FINISHING PARSE() ==========");
        return {
          title,
          messages,
          url: window.location.href
          // Add URL for metadata
        };
      } catch (error) {
        console.error("[Gemini Parser] Error during parsing:", error);
        return {
          title: "Gemini Conversation",
          messages: [],
          url: window.location.href
        };
      }
    }
    // Helper method to extract sections from Deep Research content
    extractDeepResearchSections(contentElement) {
      console.log("[Gemini Parser] Extracting Deep Research sections...");
      const sections = [];
      const text = contentElement.innerText || "";
      const patterns = [
        // Pattern 1: "Prompt:" and "Response:" sections
        {
          promptRegex: /(?:Prompt|You said)[:\s]*\n*([\s\S]*?)(?=\n\s*(?:Response|I've completed|Generating|Start research)|$)/i,
          responseRegex: /(?:Response|I've completed|Generating|Start research)[:\s]*\n*([\s\S]*?)(?=\n\s*(?:Prompt|You said)|$)/i
        },
        // Pattern 2: Question/Answer format
        {
          promptRegex: /(?:Question|Q)[:\s]*\n*([\s\S]*?)(?=\n\s*(?:Answer|A|Response)|$)/i,
          responseRegex: /(?:Answer|A|Response)[:\s]*\n*([\s\S]*?)(?=\n\s*(?:Question|Q)|$)/i
        },
        // Pattern 3: Look for research plan and results
        {
          promptRegex: /(?:Research plan|Research query|What is|How has|What's the projection)[:\s]*\n*([\s\S]*?)(?=\n\s*(?:I've completed|Research|Analysis|Results)|$)/i,
          responseRegex: /(?:I've completed|Research|Analysis|Results|Findings)[:\s]*\n*([\s\S]*?)(?=\n\s*(?:Research plan|Research query|What is|How has)|$)/i
        }
      ];
      for (const pattern of patterns) {
        console.log("[Gemini Parser] Trying pattern...");
        const promptMatches = text.match(pattern.promptRegex);
        const responseMatches = text.match(pattern.responseRegex);
        if (promptMatches && promptMatches[1]) {
          const promptContent = promptMatches[1].trim();
          console.log("[Gemini Parser] Found prompt content, length:", promptContent.length);
          if (promptContent.length > 20) {
            sections.push({
              role: "User",
              content: promptContent
            });
            console.log("[Gemini Parser] Added prompt section");
          }
        }
        if (responseMatches && responseMatches[1]) {
          const responseContent = responseMatches[1].trim();
          console.log("[Gemini Parser] Found response content, length:", responseContent.length);
          if (responseContent.length > 50) {
            sections.push({
              role: "Model",
              content: responseContent
            });
            console.log("[Gemini Parser] Added response section");
          }
        }
        if (sections.length > 0) {
          console.log("[Gemini Parser] Found sections using pattern matching");
          return sections;
        }
      }
      console.log("[Gemini Parser] Trying HTML structure extraction...");
      const userElements = contentElement.querySelectorAll(
        '.user-query, .prompt, .question, [data-role="user"]'
      );
      console.log("[Gemini Parser] Found user elements:", userElements.length);
      userElements.forEach((el) => {
        const clone = el.cloneNode(true);
        clone.querySelectorAll('.cdk-visually-hidden, [class*="screen-reader"]').forEach((subEl) => subEl.remove());
        const content = clone.innerText.trim();
        if (content.length > 20) {
          sections.push({
            role: "User",
            content
          });
          console.log("[Gemini Parser] Added user element from HTML structure");
        }
      });
      const responseElements = contentElement.querySelectorAll(
        '.model-response, .response, .answer, [data-role="model"], .research-content'
      );
      console.log("[Gemini Parser] Found response elements:", responseElements.length);
      responseElements.forEach((el) => {
        const content = el.innerText.trim();
        if (content.length > 50) {
          sections.push({
            role: "Model",
            content
          });
          console.log("[Gemini Parser] Added response element from HTML structure");
        }
      });
      if (sections.length === 0) {
        console.log("[Gemini Parser] Trying delimiter splitting...");
        const delimiterPatterns = [
          /\n\s*You said\s*\n/i,
          /\n\s*Response\s*\n/i,
          /\n\s*Prompt\s*\n/i,
          /\n\s*I've completed\s*\n/i
        ];
        let parts = [text];
        delimiterPatterns.forEach((pattern) => {
          parts = parts.flatMap((part) => part.split(pattern));
        });
        parts.forEach((part, index) => {
          const trimmedPart = part.trim();
          if (trimmedPart.length > 50) {
            const role = index % 2 === 0 ? "User" : "Model";
            sections.push({
              role,
              content: trimmedPart
            });
            console.log("[Gemini Parser] Added delimiter section, role:", role);
          }
        });
      }
      console.log("[Gemini Parser] Total sections extracted:", sections.length);
      return sections;
    }
    // Helper method to extract content from Deep Research immersive panel
    extractDeepResearchPanelContent(panelElement) {
      console.log("[Gemini Parser] Looking for Deep Research panel content...");
      const sections = [];
      console.log("[Gemini Parser] Panel element found:", !!panelElement);
      console.log(
        "[Gemini Parser] Panel innerText length:",
        panelElement.innerText ? panelElement.innerText.length : 0
      );
      try {
        const contentSelectors = [
          ".markdown",
          ".content",
          ".research-content",
          ".panel-content",
          'div[class*="content"]',
          'div[class*="markdown"]',
          'div[class*="research"]'
        ];
        for (const selector of contentSelectors) {
          console.log("[Gemini Parser] Trying selector:", selector);
          const contentElements = panelElement.querySelectorAll(selector);
          console.log("[Gemini Parser] Found elements:", contentElements.length);
          contentElements.forEach((element) => {
            const text = element.innerText.trim();
            if (text.length > 100) {
              sections.push({
                role: "Model",
                content: text
              });
              console.log("[Gemini Parser] Added panel content via selector:", selector);
            }
          });
        }
        if (sections.length === 0) {
          console.log("[Gemini Parser] No structured content found, extracting all panel text...");
          const panelText = panelElement.innerText.trim();
          console.log("[Gemini Parser] Panel text length:", panelText.length);
          if (panelText.length > 200) {
            const parts = this.splitIntoSections(panelText);
            console.log("[Gemini Parser] Split into parts:", parts.length);
            parts.forEach((part) => {
              if (part.length > 50) {
                sections.push({
                  role: "Model",
                  content: part
                });
                console.log("[Gemini Parser] Added panel text part");
              }
            });
          }
        }
      } catch (error) {
        console.error("[Gemini Parser] Error extracting panel content:", error);
      }
      console.log("[Gemini Parser] Panel content extraction complete, sections:", sections.length);
      return sections;
    }
    // Helper method to split text into logical sections
    splitIntoSections(text) {
      console.log("[Gemini Parser] Splitting text into sections...");
      const sections = [];
      const delimiters = [
        /\n\n+/g,
        // Double newlines
        /\n(?=[A-Z])/g,
        // Newline followed by capital letter
        /\.\s+/g
        // Period followed by space
      ];
      let parts = [text];
      delimiters.forEach((delimiter) => {
        parts = parts.flatMap((part) => part.split(delimiter));
      });
      parts.forEach((part) => {
        const cleaned = part.trim();
        if (cleaned.length > 50 && !cleaned.match(/^\d+$/)) {
          sections.push(cleaned);
          console.log("[Gemini Parser] Added split section, length:", cleaned.length);
        }
      });
      console.log("[Gemini Parser] Text splitting complete, sections:", sections.length);
      return sections;
    }
  };

  // shared/inject-page.js
  function injectPage(code) {
    const script = document.createElement("script");
    const nonce = document.querySelector("script[nonce]")?.nonce;
    if (nonce) script.nonce = nonce;
    script.textContent = `document.currentScript.dataset.ran = '1';
${code}`;
    (document.head || document.documentElement).append(script);
    const ran = script.dataset.ran === "1";
    script.remove();
    return ran;
  }

  // src/ai-chat-export/src/content/claude_react_reader.page.js
  var claude_react_reader_page_default = "(() => {\n  // Listen for messages from the content script\n  window.addEventListener('message', (event) => {\n    // Security check: ensure message is from same origin\n    if (event.origin !== window.location.origin) return;\n\n    if (event.data?.type === 'ReqAtftInfo') {\n      const index = event.data.idx;\n      const artifacts = document.querySelectorAll('.artifact-block-cell, [class~=\"group/artifact-block\"]');\n      const artifactElement = artifacts[index];\n\n      let artifactInfo = null;\n\n      if (artifactElement) {\n        try {\n          // Try to find the React Fiber key\n          const key = Object.keys(artifactElement).find((k) => k.startsWith('__reactFiber'));\n          if (key) {\n            const fiber = artifactElement[key];\n            // Navigate React props structure to find the artifact data\n            // Path based on reference extension research:\n            // memoizedProps -> children -> flatMap(props.properties) -> find(id)\n\n            const children = fiber.memoizedProps?.children;\n            if (Array.isArray(children)) {\n              // Try to find the component with properties\n              const candidate = children\n                .flatMap((c) => {\n                  // Sometimes structure varies, try to find props.properties\n                  return c?.props?.properties ? [c.props] : [];\n                })\n                .find((p) => p.properties && p.properties.id);\n\n              if (candidate) {\n                artifactInfo = candidate.properties;\n              }\n            }\n\n            // Since the redesign of 2026 the component around the card gets the artifact as `properties`.\n            for (let parent = fiber.return, depth = 0; !artifactInfo && parent && depth < 6; parent = parent.return, depth++) {\n              if (parent.memoizedProps?.properties?.id) artifactInfo = parent.memoizedProps.properties;\n            }\n            if (artifactInfo) {\n              const { title, content, language } = artifactInfo;\n              artifactInfo = { title, content, language };\n            }\n          }\n        } catch (e) {\n          console.error('[AI Export] Error reading React internals:', e);\n        }\n      }\n\n      window.postMessage(\n        {\n          type: 'RspAtftInfo',\n          idx: index,\n          atftInfo: artifactInfo,\n        },\n        window.location.origin,\n      );\n    }\n  });\n})();\n";

  // src/ai-chat-export/src/content/parsers/claude.js
  var readerInjected = false;
  var ARTIFACT = '.artifact-block-cell, [class~="group/artifact-block"]';
  var ClaudeParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("claude.ai");
    }
    async parse() {
      const title = document.title || "Claude Chat";
      const messages = [];
      if (!readerInjected && document.querySelector(ARTIFACT)) {
        readerInjected = injectPage(claude_react_reader_page_default);
      }
      const getArtifactInfo = (index) => {
        if (!readerInjected) return Promise.resolve(null);
        return new Promise((resolve) => {
          const handler = (event) => {
            if (event.data?.type === "RspAtftInfo" && event.data.idx === index) {
              window.removeEventListener("message", handler);
              resolve(event.data.atftInfo);
            }
          };
          window.addEventListener("message", handler);
          window.postMessage({ type: "ReqAtftInfo", idx: index }, window.location.origin);
          setTimeout(() => {
            window.removeEventListener("message", handler);
            resolve(null);
          }, 1e3);
        });
      };
      const strictSelectors = [
        '[data-testid="user-message"]',
        ".font-claude-message",
        ".font-claude-response",
        ARTIFACT
      ].join(", ");
      const fallbackSelectors = ["div.font-serif"].join(", ");
      const strictCandidates = Array.from(document.querySelectorAll(strictSelectors));
      const fallbackCandidates = Array.from(document.querySelectorAll(fallbackSelectors));
      const validFallbacks = fallbackCandidates.filter((fallback) => {
        const overlapsWithError = strictCandidates.some(
          (strict) => strict.contains(fallback) || fallback.contains(strict) && !strict.matches(ARTIFACT)
        );
        return !overlapsWithError;
      });
      const combined = [.../* @__PURE__ */ new Set([...strictCandidates, ...validFallbacks])];
      const allElements = combined.sort((a, b) => {
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
      const artifactElements = document.querySelectorAll(ARTIFACT);
      const artifactMap = /* @__PURE__ */ new Map();
      artifactElements.forEach((el, index) => artifactMap.set(el, index));
      for (const el of allElements) {
        let role = "Unknown";
        let content = "";
        if (el.matches('[data-testid="user-message"]')) {
          role = "User";
          const clone = el.cloneNode(true);
          clone.querySelectorAll("button").forEach((btn) => btn.remove());
          content = convertToMarkdown(clone);
        } else if (el.matches(".font-claude-message") || el.matches(".font-claude-response") || el.matches("div.font-serif")) {
          role = "Claude";
          const clone = el.cloneNode(true);
          clone.querySelectorAll(`button, ${ARTIFACT}`).forEach((extra) => extra.remove());
          content = convertToMarkdown(clone);
        } else if (el.matches(ARTIFACT)) {
          role = "Claude Artifact";
          const index = artifactMap.get(el);
          if (index !== void 0) {
            const info = await getArtifactInfo(index);
            if (info?.content) {
              const artTitle = info.title || "Artifact";
              const artContent = info.content || "";
              const artLang = info.language || "text";
              if (artLang === "markdown" || artLang === "text") {
                const quotedContent = artContent.split("\n").map((line) => `> ${line}`).join("\n");
                content = `

> **Artifact: ${artTitle}**

${quotedContent}

`;
              } else {
                content = `

> **Artifact: ${artTitle}**
\`\`\`${artLang}
${artContent}
\`\`\`

`;
              }
            } else {
              const header = el.querySelector(".flex.items-center.gap-2") || el.querySelector(".font-bold");
              const fallbackTitle = info?.title || (header || el).innerText.trim().split("\n")[0] || "Unknown Artifact";
              content = `
> [Artifact: ${fallbackTitle} - content extraction failed]
`;
            }
          }
        }
        if (content) {
          messages.push({ role, content });
        }
      }
      const metadata = {
        Source: "Claude",
        Date: (/* @__PURE__ */ new Date()).toLocaleString(),
        Link: window.location.href,
        Model: "Claude"
      };
      return { title, messages, metadata };
    }
  };

  // src/ai-chat-export/src/content/parsers/qwen.js
  var QwenParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("qwen.ai") || url.includes("qwenlm.ai");
    }
    async parse() {
      const titleSelectors = [
        ".chat-item-drag-link-content-tip-text",
        ".ant-tooltip-inner",
        'input[placeholder*="title"]',
        ".chat-title",
        "h1",
        "title"
      ];
      let title = "Qwen Chat";
      for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element) {
          const text = element.textContent || element.value || element.innerText;
          if (text && text.trim() && text !== document.title) {
            title = text.trim();
            break;
          }
        }
      }
      const messages = [];
      const chatMessages = document.querySelectorAll(".qwen-chat-message");
      chatMessages.forEach((message) => {
        const isUser = message.classList.contains("qwen-chat-message-user");
        const role = isUser ? "User" : "Qwen";
        let content = "";
        let attachments = [];
        if (isUser) {
          const fileItems = message.querySelectorAll('[class*="__file-message-document___"]');
          fileItems.forEach((item) => {
            const fileNameEl = item.querySelector(".fileitem-file-name-text");
            const fileExtEl = item.querySelector(".fileitem-file-name-ext");
            const fileSizeEl = item.querySelector(".fileitem-file-size span");
            if (fileNameEl && fileExtEl) {
              const fileName = fileNameEl.textContent.trim();
              const fileExt = fileExtEl.textContent.trim();
              const fileSize = fileSizeEl ? fileSizeEl.textContent.trim() : "";
              attachments.push({
                name: fileName + fileExt,
                size: fileSize
              });
            }
          });
          const userContent = message.querySelector(".user-message-content");
          if (userContent) {
            content = convertToMarkdown(userContent);
          }
        } else {
          const markdownContent = message.querySelector(".qwen-markdown");
          if (markdownContent) {
            content = convertToMarkdown(markdownContent);
          }
        }
        if (attachments.length > 0) {
          const attachmentList = attachments.map((att) => `- **${att.name}** (${att.size})`).join("\n");
          content = content + "\n\n**Attachments:**\n" + attachmentList;
        }
        if (content && content.trim()) {
          messages.push({ role, content: content.trim() });
        }
      });
      return { title, messages };
    }
  };

  // src/ai-chat-export/src/content/parsers/perplexity.js
  var PerplexityParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("perplexity.ai");
    }
    async parse() {
      const rawTitle = document.querySelector(".share-title-section h1")?.textContent || document.querySelector("h1")?.textContent || document.title || "Perplexity Search";
      const title = rawTitle.trim().replace(/\s+/g, " ");
      const messages = [];
      const threadContainer = document.querySelector(".max-w-threadContentWidth") || document.body;
      const userSelectors = [
        "h1.group\\/query",
        ".group\\/query",
        ".whitespace-pre-line.text-pretty",
        '[data-testid="search-bar-input"]'
        // fallback for input? typically input is not the message display
      ];
      const assistantSelectors = ['div[id^="markdown-content-"]', ".prose"];
      const selectorString = [...userSelectors, ...assistantSelectors].join(", ");
      const elements = threadContainer.querySelectorAll(selectorString);
      const getRole = (el) => {
        for (const s of userSelectors) {
          if (el.matches(s)) return "User";
        }
        for (const s of assistantSelectors) {
          if (el.matches(s)) return "Perplexity";
        }
        return "Unknown";
      };
      const seenText = /* @__PURE__ */ new Set();
      elements.forEach((el) => {
        if (el.closest('[class*="related"], [class*="sources"]')) return;
        const role = getRole(el);
        let text = convertToMarkdown(el);
        text = text.trim();
        if (!text || seenText.has(text)) return;
        seenText.add(text);
        messages.push({ role, content: text });
      });
      return { title, messages };
    }
  };

  // src/ai-chat-export/src/content/parsers/deepseek.js
  var DeepSeekParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("chat.deepseek.com");
    }
    async parse() {
      const title = document.title || "DeepSeek Chat";
      const messages = [];
      const userSelector = ".fbb737a4";
      const assistantSelector = ".ds-markdown";
      const allElements = document.querySelectorAll(`${userSelector}, ${assistantSelector}`);
      allElements.forEach((el) => {
        let role = "Unknown";
        if (el.matches(userSelector)) {
          role = "User";
        } else if (el.matches(assistantSelector)) {
          role = "DeepSeek";
        }
        const text = convertToMarkdown(el);
        if (text.trim()) {
          messages.push({ role, content: text.trim() });
        }
      });
      if (messages.length === 0) {
        const messageRows = document.querySelectorAll(".ds-message-row, .message-row");
        messageRows.forEach((row) => {
          const isUser = row.classList.contains("ds-user-message");
          const role = isUser ? "User" : "DeepSeek";
          const text = convertToMarkdown(row);
          if (text.trim()) {
            messages.push({ role, content: text.trim() });
          }
        });
      }
      return { title, messages };
    }
  };

  // src/ai-chat-export/src/content/parsers/meta.js
  var MetaParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("meta.ai");
    }
    async parse() {
      const titleInput = document.querySelector('input[placeholder="Conversation title"]');
      const titleButton = document.querySelector('[data-slot="button"] span.truncate');
      const title = titleInput && titleInput.value ? titleInput.value : titleButton ? titleButton.innerText : "Meta AI Session";
      const messages = [];
      const messageElements = Array.from(
        document.querySelectorAll(
          '[data-message-type="user"], [data-testid="assistant-message"], [data-message-id$="_user"], [data-message-id$="_assistant"]'
        )
      );
      const uniqueElements = messageElements.filter((el) => {
        let parent = el.parentElement;
        while (parent) {
          if (messageElements.includes(parent)) {
            return false;
          }
          parent = parent.parentElement;
        }
        return true;
      });
      uniqueElements.forEach((el) => {
        let role = "Unknown";
        let content = "";
        const isUser = el.matches('[data-message-type="user"]') || el.getAttribute("data-message-id") && el.getAttribute("data-message-id").endsWith("_user");
        const isAssistant = el.matches('[data-testid="assistant-message"]') || el.getAttribute("data-message-id") && el.getAttribute("data-message-id").endsWith("_assistant");
        if (isUser) {
          role = "User";
          const textEl = el.querySelector('[data-slot="text"].text-response') || el.querySelector(".whitespace-pre-wrap");
          if (textEl) {
            content = convertToMarkdown(textEl);
          } else {
            content = convertToMarkdown(el);
          }
        } else if (isAssistant) {
          role = "Meta AI";
          const contentEl = el.querySelector(".markdown-content") || el.querySelector(".ur-markdown") || el.querySelector(".prose");
          if (contentEl) {
            const clone = contentEl.cloneNode(true);
            const noiseSelectors = [
              "button",
              ".ur-citation-pill",
              "svg",
              '[data-testid="citation-pill"]',
              '[data-testid="thinking-status"]'
            ];
            noiseSelectors.forEach((sel) => {
              clone.querySelectorAll(sel).forEach((n) => n.remove());
            });
            content = convertToMarkdown(clone);
          } else {
            content = convertToMarkdown(el);
          }
        }
        if (content) {
          messages.push({ role, content });
        }
      });
      const metadata = {
        Source: "Meta AI",
        Date: (/* @__PURE__ */ new Date()).toLocaleString(),
        Link: window.location.href
      };
      return { title, messages, metadata };
    }
  };

  // src/ai-chat-export/src/content/parsers/mistral.js
  var MistralParser = class extends ChatParser {
    isAvailable(url) {
      return url.includes("chat.mistral.ai");
    }
    async parse() {
      const titleElement = document.querySelector("span.truncate.text-sm");
      let title = "Mistral Conversation";
      if (titleElement && titleElement.innerText) {
        title = titleElement.innerText.trim();
      } else if (document.title) {
        title = document.title.replace(" - Mistral", "").trim();
      }
      const messages = [];
      const messageElements = document.querySelectorAll("[data-message-author-role]");
      for (const el of messageElements) {
        const role = el.getAttribute("data-message-author-role");
        if (role === "user") {
          const contentEl = el.querySelector(".select-text") || el.querySelector(".whitespace-pre-wrap");
          if (contentEl) {
            messages.push({
              role: "User",
              content: contentEl.innerText.trim()
            });
          }
        } else if (role === "assistant") {
          const answerEl = el.querySelector('[data-message-part-type="answer"]');
          if (answerEl) {
            const markdown = convertToMarkdown(answerEl.innerHTML);
            messages.push({
              role: "Mistral",
              content: markdown
            });
          }
        }
      }
      return { title, messages };
    }
  };

  // src/ai-chat-export/src/content/parsers/google_search_ai.js
  var GoogleSearchAIParser = class extends ChatParser {
    isAvailable(url) {
      return /google\.[a-z.]+\/search/.test(url);
    }
    async parse() {
      const title = document.title || "Google Search AI Overview";
      const messages = [];
      let userQuery = "";
      const uqEl = document.querySelector("[data-uq]");
      if (uqEl) {
        userQuery = uqEl.getAttribute("data-uq");
      }
      if (!userQuery) {
        const qEl = document.querySelector("[data-q]");
        if (qEl) {
          userQuery = qEl.getAttribute("data-q");
        }
      }
      if (!userQuery) {
        try {
          const url = new URL(window.location.href);
          userQuery = url.searchParams.get("q");
        } catch {
        }
      }
      if (!userQuery) {
        const textarea = document.querySelector("textarea.gLFyf") || document.querySelector("textarea.ITIRGe") || document.querySelector('input[name="q"]');
        if (textarea) {
          userQuery = textarea.value || textarea.textContent;
        }
      }
      if (userQuery) {
        messages.push({ role: "User", content: userQuery.trim() });
      }
      const responseContainer = document.querySelector('[data-container-id="main-col"]') || document.querySelector('[data-container-id="model-response-placeholder"]');
      if (responseContainer) {
        const text = convertToMarkdown(responseContainer);
        if (text.trim()) {
          messages.push({ role: "Model", content: text.trim() });
        }
      }
      return { title, messages };
    }
  };

  // src/ai-chat-export/src/content/main.js
  var parsers = [
    new ChatGPTParser(),
    new GeminiParser(),
    new ClaudeParser(),
    new QwenParser(),
    new PerplexityParser(),
    new DeepSeekParser(),
    new MetaParser(),
    new MistralParser(),
    new GoogleSearchAIParser()
  ];
  function detectParser() {
    const currentUrl = window.location.href;
    return parsers.find((p) => p.isAvailable(currentUrl)) || null;
  }
  function getPlatformSource() {
    const hostname = window.location.hostname;
    if (hostname.includes("claude.ai")) return "claude";
    if (hostname.includes("chatgpt.com")) return "chatgpt";
    if (hostname.includes("deepseek.com")) return "deepseek";
    if (hostname.includes("mistral.ai")) return "mistral";
    if (hostname.includes("gemini.google.com")) return "gemini";
    if (hostname.includes("qwenlm.ai") || hostname.includes("qwen.ai")) return "qwen";
    if (hostname.includes("meta.ai")) return "meta";
    if (hostname.includes("perplexity.ai")) return "perplexity";
    if (hostname.includes("google.com")) return "google";
    return "claude";
  }
  async function getMessages() {
    const activeParser = detectParser();
    if (!activeParser) throw new Error("No parser available for this site.");
    const conversation = await activeParser.parse({ full: true });
    const platformSource = getPlatformSource();
    const content = conversation.messages.map((msg) => {
      const roleLower = msg.role ? msg.role.toLowerCase() : "";
      const source = roleLower === "user" || roleLower === "human" ? "user" : platformSource;
      let message = msg.content || "";
      let thinking = msg.thinking || "";
      const thinkMatch = message.match(/<think>([\s\S]*?)<\/think>/i);
      if (thinkMatch) {
        thinking = thinkMatch[1].trim();
        message = message.replace(/<think>([\s\S]*?)<\/think>/i, "").trim();
      }
      return { source, message, ...thinking && { thinking } };
    });
    if (content.length === 0) throw new Error("Conversation is empty or could not be extracted.");
    return { title: conversation.title || "Conversation", content };
  }

  // shared/download.js
  var REVOKE_DELAY_MS = 3e4;
  function downloadFile(content, filename, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }

  // src/ai-chat-export/src/excerpt-utils.js
  (function initAIChatExportExcerptUtils(root) {
    const EXCERPT_HEADER_RE = /excerpt(?:\\?_)+from(?:\\?_)+previous(?:\\?_)+claude(?:\\?_)+message\.txt:\s*(?:\r?\n){2}/g;
    const EXCERPT_MARKER = "excerpt_from_previous_claude_message.txt:";
    const FENCED_EXCERPT_RE = /^```[^\n\r]*\r?\n([\s\S]*?)\r?\n```/;
    function splitTextOnExcerpts(text) {
      const parts = [];
      let cursor = 0;
      const headerRe = new RegExp(EXCERPT_HEADER_RE.source, "g");
      let headerMatch;
      while ((headerMatch = headerRe.exec(text)) !== null) {
        const excerptStart = headerMatch.index;
        const bodyStart = headerRe.lastIndex;
        if (excerptStart > cursor) {
          parts.push({ type: "markdown", content: text.slice(cursor, excerptStart) });
        }
        const remaining = text.slice(bodyStart);
        const fencedMatch = remaining.match(FENCED_EXCERPT_RE);
        let excerptContent = "";
        let blockEnd = bodyStart;
        if (fencedMatch) {
          excerptContent = (fencedMatch[1] || "").trim();
          blockEnd = bodyStart + fencedMatch[0].length;
        } else {
          const nextParagraphBreak = text.slice(bodyStart).search(/\r?\n\r?\n/);
          blockEnd = nextParagraphBreak === -1 ? text.length : bodyStart + nextParagraphBreak;
          excerptContent = text.slice(bodyStart, blockEnd).trim();
        }
        if (excerptContent) {
          parts.push({ type: "excerpt", content: excerptContent });
        }
        cursor = blockEnd;
        headerRe.lastIndex = blockEnd;
      }
      if (cursor < text.length) {
        parts.push({ type: "markdown", content: text.slice(cursor) });
      }
      return parts.length > 0 ? parts : [{ type: "markdown", content: text }];
    }
    function transformExcerptBlocks(text, transformExcerpt) {
      const parts = splitTextOnExcerpts(text);
      return parts.map((part) => {
        if (part.type !== "excerpt") return part.content;
        return transformExcerpt(part.content);
      }).join("");
    }
    root.AIChatExportExcerptUtils = {
      EXCERPT_HEADER_RE,
      EXCERPT_MARKER,
      FENCED_EXCERPT_RE,
      splitTextOnExcerpts,
      transformExcerptBlocks
    };
  })(globalThis);

  // src/ai-chat-export/src/ui.js
  var import_export_utils = __toESM(require_export_utils());

  // src/ai-chat-export/src/images/icon-128.png
  var icon_128_default = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAAXNSR0IArs4c6QAADxZJREFUeF7tXX2IXNUV/90X86EbBBOaKMaSEE1mdz4srJZIKWiJCBqTQFGRSv4sFBpRUTQRWmwxCoqKKfRvgyAqhSRupWJaxSKxyBacj93JxhDFpJrIJiJZ87HJu+W87B0nszPzzrnvvreZeW/+Sdi5955zz/ndc8859547Cgl/SqXVy3x/wa3wdQkKOQ29SkFdB2ApgMUA5ifMUtLkpgGcAjCpob9WUIehUYenyp537tNy+dDxJBlSSRArDg6u9z19twLWAygmQbOHaVQ0sM/z1buV8fF9cc8jNgAUi7mi1tgCjQcBXB/3RPp0/KNQeEMp7KpU6pU45ugcADOrfasCNsbBcFrH1MBez1c7XVsFZwAoDQ6u8z39NIANaVVSQvMe8Xz1bHl8/BMX9CIDYHh4+KqzZ6eeh8ZWFwxlYzAloLBz4cKBp0ZHR39g9mjbLBIAikNrN/lKvaKAlVGYyPraSUADX3haP1IZO7DHbgTAGgCFQm4HNLbZEs76OZSAwnPVan27zYhiAAwNDS1WSr+uoDfZEExbn2VXLcAdK5YE084vHcBPrlwA+ht9jv9wLvj329Pngv/XTkyhNnmq8XeJrDTUHq3VQ2NjY5RjYH9EACiV1q7yz6u3oTDMppDShg+suTZQeH4p5bZkHwLDh0dO4s2Jb2QdNUa9K/R95fKBw9yObAAUi2ty2vf2AriJO3ga25HCf3/zDY1VHkUGlkA4qDx/Y6UyUefQZgEgWPkX1HuZ8juLlMw6Kd5mxYcpioDwx08OSbaGg948fRfHEoQCgPZ8D/6HmdnvrCZS+p9uWx2mx0jfi62BxqgP7/YwnyAUAPn84O7M4Ztb5RvqUhCQY1irjW/uhryuAMhCve6LNomV346DtyaO8R3EkBCxIwAoyaOV2h3JbvVx57lSvgkf//LZV0HIyPkorTd3Sha1BQCld8+cmaplGb724iWH75l1q514+hwFtmsjcQwpY7ho0UC+Xdq4LQAKhdyrWW6/s2rI4YvD25eCgUDwu3+N87op7KxW6w+3Np4FgJlTvf28UdPXytb0k7Io41ebnAqEVp08FViQ/JKBi/9aJIxoHNoKPvjqBEsRnq9uaz1FnAWAQj73Tnak63b10179h/2HuirJpIzvX7OcpczmyIBtBYCRaq1+bzOBSwBAlzm0p98XcZCixnfcsCRI9nA/0rCNxrXJJEqsgPLVnc2XSi4BQD6f25Pd5OmsXlI+gYD7oVXP9dSbx5Q6mRwLY8anm0W1Wr1xkNcAQHCHz0eZO7k0tvvrrwbZnr8oVm8jTImvIXIGASgPJXPHsAGAQiH3AjQeT6NiOXOWmH/JiuxGW2JxRNZG4cVqtf4E0f4RAPnckez2bmd10PEu10Ejp8yc9XPA1akNbQVkdTgfigTIF2B+jlZr9RUNAGTOX7jYJKvx1yOfhQ/IbMHNOUitjnEGAwuQz+deUsCjTJ5S2YwLAOFKDJUl1/JIAaCBl2u1+mMBAAr5HDl/WcVOF3VwV+JcAUDqCAKoVGv1kgpq9S7MPxYKxZQ34AIgqvffKmau82kBAHjzpperQmHwHmg9knL9hk6fCwDXFiBOAECpDaowlNsGhR2hEkh5A64PIN2Lw8QaK12N7aqQz70GYEsYI2n/nuuMTZ6exm//OeZMXNzkk6Xl2aXy+bUfKahfOuO4TwfimmKa/kv//RIf/++7yJKQZANtAKCh/00W4CCAGyNz2+cDSJIyZ877+M0/oldzc/0OEr0oE/ijrj4nANBh8jV9rr9I06OV+MCa5aIz+/1ff4cXR7+0psvdcgwBy+TTSQIA1Sf1+7MsVoqIetffNiSUmH6amI35nxHINAFAW0mnzztJV2AncZBy3jp4jH02YEPX0vwHLGcAaNEcOXv337ScfezLWQdhF0PI0lDRqE1JWdSwMwPAjAZt9nmO8lvbBFXATde5o9wHjOD8NdjKAAAEK09y08dG8XH0ibD3ZwAgCUhi+zgUGGXMqKbf0E6lBUjK3EdRcLe+kqKQMB5SBYCoYV07YX5/7jyuXnBFmJydfh/F629lZM4AYJ5JMU+mtD6X4lRiAGzCq248mP1XeoM3yrxIRpKaQA6txABgCh84z6aYKpoPjpy0fjPHTN51WEd775sTx2Z58vQOEPfOIEcxrW1c7fmJWwCbQod2oZMU+a73ec7qc21ljBxsM4ocoMVmAeLYb7lZNddhnUQBtiVe7ZQloctRdrs2sQAgrpVAE+iWVXMd1pHZJctjc8XbJHjuWHGN6BDJzO+DIyes6EqB4BwAkiNMKbPN7ZtXx1yYewnvzdm+ZVdS2nd+kGq+6OvQzwcAx0+fY1f5SmiHtXUKgKSUbyZFR64UgtmWVrcTjqTQMky4vfC9MwAkrXzXwnWRVnXNUxLjOQGAa6criYkbGu3CuiTpzzWtyACQXl6Y6wkb+pyw7nLhNU4+IgPgbxtujswfKcNkBiMPxhggifCKwcZl0SQSAGxNPymAPvROjjkbNwAgi0Lv5sRxPBslrLsstBUDE9YAkNyStTG7LlO4mbnvjBxrAEhXv42X7SKrlrawTmokrAHArVghhqIcZBAInrxlJVZefaVobty0sWjQPmxsDQCJ8xf1xQzJdjPt+/jzfw5bPc7Uh/oNnZIVACQ5d1eXF568ZRV+fu3VoROiBq5osoj1eCMrAEj2f8uKlVlilViBLMzjozJWANg4ft1Y56abXdPli7P3WloBgOsAulYEFwBRnM7eU2E0jmMFgOsQjHvPIAMAHxSxAsC1M5YBgK9YbksrAHBNsWtnjOt8ut56uMLsxXaxAsC1KZ4r36MXFcvl2QoA3JVo83RZN8a5ySfXlocrzF5sZwUASSLIlSO49Wc/xe0reA+ZuKLZiwqV8mwFAElSxkUdm/TSSdTUs1SIvdzeCgA0Ya4jGPUwiPo/94sbseaaAZGcs8MgnrisAcANyQwbNvuyi+ISU1Fkc7efJ8LebmUNAMk2YEQkuZghNfvd1JD2i5/dZGMNABpUagUMI2SeayemgsKI1udSqMiSU0Bqs+6yK2GzpRYJADZWoJUFY5qTvhSaVOmVDVCT7BMJAMSoJCRMcmJhtAh49Hwb90cXw8br1e8jAyDKVnA5CC3t24ITALjw1ucaDGkNG50AgJSX5FMpBixffH8aU9MXnBeHklVIS9joDAAGBHE/ldIur+DiFZJmC+Q6bDTl4VQaTp/m8vAgUXbi4g9Kz4U/4hQARoi24SF3G+h0z8BlMUmgmIgPRNiEtOaBiOaqKa5cbNrFAgBjDejU0GXtPkchtNrorV+i6yq0pCwmN2x0UcxC8jM5EslD05cVAAwzLl7vkGQQXdJtFignbIzD8oU9NG2j9OY+sVmAVsakb+bQaq9NTuHNiW8izTGpbUFyOGYzIRenqu3oJgaAdoC46BAtaLyXY/ZdGwGF9THbkattwYSNRNf1VtdpLnGAYM4AEKawOL7vh3yFzXbYTZapAkCzf2Dz4wxxgNJmTJeWIJUAMEJ37R/YKNO2j6v7lqkGgAlXXYeNtkqV9nNx/T31AIgrbOzmyH17mu5BTDUyglFyJVGLbzIAtGgqjm0hLIdgIpNn1q0WJ6+i1l5kAOiwVF2FjRIF2WYRo1gBAkD2w5EdQGDSyrYvltlchCVWpPchJSBrmWrww5HZT8eGeF82p40TJ6ew7ePPpX5do70krRwhIgh+Ojb78WimmrilaRe0xv1/LzNHbd9MmrSy3AY+z34+nqkmyd1HS2XM4kRy6dZmuzE/H/8agC1MOaS2mcQku3oXiYTNPWSy9AN2qcJQbhsUdqRWs8yJcyuiLRXRkYtYAaCxXRUKg/dA6xGmHFLbjAsAF9m5ZiFzLY+VI6jUBlUqrV7mX5h/8fXm7BN5JbouTeeGhDYA8OZNL1c040I+Ry5rMdN/ZwlwTbGNM9ZN7lzn0wIAlWqtXgoAkM/nXlLAoxkAOkuAuwW49gHioquBl2u1+mMBAIqDg+u1p9/PANBZArHuxV0EH9e7SMpXd1bGx/cFAJjZBo4AuD4DQXsJcAFAvV3lAWgsbvJJ6HwerdbqK2j8HwFQyL0AjcczALSXANcZo96utgGu30E0Rc6nwovVav2JSwBQLOaK2ke0/GWfo4drjkkMUZ1BCeCIniT5pDyUKpV65RIAzDiDexSwsc/1aD09rkNGBKJc3pTWWUrMvwb21mr1TUYIjS0gcwbDcSFdlTZFHVIaUvNvnL+2AJhxBt8BsCFcHOlsIdmXjYS4pecSR9OMLYz/R6q1+r3NmrvEAtAXpcHBdb6n96dTveGztlmhZkugu4BBzd/M+0hk6qliOMqbSBLnz/PVbeXx8U+6AiCwAoXcq9DYGi6OdLawsQJxSEoUbSjsrFbrD7fyMcsCUIPh4eGrzpyZqilgZRyM9/qYUictrvly8w0a+GLRooH86OjoDywABA7h0NpNWqndcTHf6+NKLmvEMVeu8om20npzZezAnnZ8tLUApmGhkNsBjW1xTKAfxuQe1LieqyjHoPBctVrf3omHrgCgTvn84G4F3YgbXU+m18ez8dyjzFmifA21p1Yb39yNXigAhoaGFnvwP4TCcBTG+7lvUj6BxOxDY9SHd/vY2NipSACgzqXS2lX+BfUegJv6WZFR5ia9xSuhZZFVPOjN03eVywcOh9EJtQBmgGJxTU773t4MBN1F6rK0zCaTCOCg8vyNlcpEPUz5gYPIaWTaBJbgvHo72w66S82UeNkmeCwVDzL73hX6Ps7KNzMQAYA6kU+glH49cwx5S8e8jZRfMhAUfponcai3eYzSZAi/PT1t/SYSOXxaq4fC9vxWrsUAyEJEnuITbRUS6kV2AjsNQMkiX6lXsoxhoupuEKMMn6f1I52SPByurC2AGZzSxmfPTj2fnR1wxO2wjcLOhQsHnmqX3pVQiQyAhoN48RTx6ewoWSJ+q7Yjnq+ebT3VsxpJGgVwiNANY9/TW7ObRRxp8dvQTR7PVzvpJi+/V3hLZxaglVRwx1BjCzQezG4bhyuiQ4ujUHhDKewyd/isR+rQMTYANNObsQp3K2B9VoEUqsKKBvZ5vnrX9WpvRzkRADQTDmoR/QW3wtclKOQ09CoFdR2ApQAWA5gfKqLebjANgPLzkxr6awV1GBp1eKrseec+LZcPHU9yev8H5hkJdzncJEcAAAAASUVORK5CYII=";

  // src/ai-chat-export/src/share.js
  var SHARE_ORIGIN = "https://ai.ssoggy.com";
  async function uploadChat(messages) {
    let response;
    try {
      response = await gmFetch(`${SHARE_ORIGIN}/api/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messages)
      });
    } catch {
      throw new Error(`Could not reach ${new URL(SHARE_ORIGIN).host}. Is Userscripts allowed on that site?`);
    }
    if (!response.ok) throw new Error(`Server error: ${response.status} - ${(await response.text()).slice(0, 200)}`);
    const { id } = await response.json().catch(() => ({}));
    if (!id) throw new Error("The server did not return a link.");
    return `${SHARE_ORIGIN}/c/${id}`;
  }

  // src/ai-chat-export/src/ui.css
  var ui_default = ".ace-dialog {\n  width: 320px;\n  margin: auto;\n  padding: 18px;\n  border: 0;\n  border-radius: 14px;\n  background: #1a1a1a;\n  color: #e0e0e0;\n  box-shadow: var(--us-shadow);\n}\n\n.ace-dialog::backdrop {\n  background: rgba(0, 0, 0, 0.45);\n}\n\n.ace-header {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  margin-bottom: 14px;\n}\n\n.ace-header img {\n  width: 28px;\n  height: 28px;\n}\n\n.ace-header h2 {\n  flex: 1;\n  margin: 0;\n  font-size: 17px;\n  font-weight: 700;\n  color: #ffffff;\n}\n\n.ace-close {\n  display: inline-grid;\n  place-items: center;\n  width: 28px;\n  height: 28px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: #b0b0b0;\n}\n\n.ace-close:hover {\n  background: #333333;\n}\n\n.ace-row {\n  display: flex;\n  gap: 8px;\n  margin-top: 8px;\n}\n\n.ace-note {\n  margin: 6px 0 14px;\n  color: #a0a0a0;\n  font-size: 12px;\n}\n\n.ace-label {\n  margin: 0;\n  color: #b0b0b0;\n}\n\n.ace-button {\n  flex: 1;\n  padding: 9px 6px;\n  border: 0;\n  border-radius: 6px;\n  background: #333333;\n  color: #e0e0e0;\n  font-weight: 500;\n}\n\n.ace-button:hover {\n  background: #3f3f3f;\n}\n\n.ace-button--primary {\n  background: #c25f3f;\n  color: #ffffff;\n}\n\n.ace-button--primary:hover {\n  background: #a9502f;\n}\n\n.ace-button[disabled] {\n  opacity: 0.5;\n  cursor: default;\n}\n\n.ace-status {\n  min-height: 19px;\n  margin: 12px 0 0;\n  color: #ffb86c;\n  text-align: center;\n  overflow-wrap: anywhere;\n}\n\n.ace-status--error {\n  color: #ff8a8a;\n}\n";

  // src/ai-chat-export/src/ui.js
  var HOST_ID = "ai-chat-export-dialog";
  var CLOSE_ICON = "M18 6 6 18M6 6l12 12";
  var FORMATS = [
    { ext: "md", mime: "text/markdown", convert: import_export_utils.convertToMarkdown },
    { ext: "txt", mime: "text/plain", convert: import_export_utils.convertToText },
    { ext: "json", mime: "application/json", convert: import_export_utils.convertToJSON },
    { ext: "html", mime: "text/html", convert: import_export_utils.convertToHTML },
    {
      ext: "docx",
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      convert: import_export_utils.convertToDOCX
    }
  ];
  var dialog = null;
  function openExportDialog() {
    if (dialog?.open) return;
    const { host, root } = createUiHost(HOST_ID, ui_default);
    const status = createElement("p", { class: "ace-status", role: "status" });
    const buttons = [];
    const setStatus = (message, error = false) => {
      status.textContent = message;
      status.classList.toggle("ace-status--error", error);
    };
    const action = (label, run, { primary = false } = {}) => {
      const button = createElement("button", {
        type: "button",
        class: primary ? "ace-button ace-button--primary" : "ace-button",
        text: label,
        onclick: async () => {
          for (const other of buttons) other.disabled = true;
          try {
            setStatus("Reading the chat...");
            await run(await getMessages());
          } catch (error) {
            console.warn(`[${"AI-Chat-Export"}]`, error);
            setStatus(error.message || String(error), true);
          } finally {
            for (const other of buttons) other.disabled = false;
          }
        }
      });
      buttons.push(button);
      return button;
    };
    const share = action(
      "Share Online",
      async (messages) => {
        setStatus("Uploading...");
        const url = await uploadChat(messages);
        const copied = await copyText(url).then(() => true, () => false);
        setStatus(copied ? "Link copied. Opening it in a new tab..." : `Could not copy. Your link: ${url}`);
        await GM.openInTab(url);
      },
      { primary: true }
    );
    const copy = action("Copy as Markdown", async ({ title, content }) => {
      await copyText((0, import_export_utils.convertToMarkdown)(title, content));
      setStatus("Copied");
    });
    const downloads = FORMATS.map(
      ({ ext, mime, convert }) => action(`.${ext.toUpperCase()}`, async ({ title, content }) => {
        const filename = `${(0, import_export_utils.sanitizeFilename)(title)}.${ext}`;
        downloadFile(convert(title, content), filename, mime);
        setStatus(`Saved ${filename}`);
      })
    );
    dialog = createElement(
      "dialog",
      { class: "ace-dialog", "aria-label": "AI-Chat-Export" },
      createElement(
        "header",
        { class: "ace-header" },
        createElement("img", { src: icon_128_default, alt: "" }),
        createElement("h2", { text: "AI-Chat-Export" }),
        createElement(
          "button",
          { type: "button", class: "ace-close", title: "Close", "aria-label": "Close", onclick: () => dialog.close() },
          createIcon(CLOSE_ICON)
        )
      ),
      createElement("p", { class: "ace-label", text: "Download" }),
      createElement("div", { class: "ace-row" }, ...downloads.slice(0, 3)),
      createElement("div", { class: "ace-row" }, ...downloads.slice(3)),
      createElement("div", { class: "ace-row" }, copy),
      createElement("div", { class: "ace-row" }, share),
      createElement("p", {
        class: "ace-note",
        text: `Share uploads this chat to ${new URL(SHARE_ORIGIN).host}. Anyone with the link can read it.`
      }),
      status
    );
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    dialog.addEventListener("close", () => {
      host.remove();
      dialog = null;
    });
    root.append(dialog);
    dialog.showModal();
  }

  // src/ai-chat-export/src/index.js
  var DOWNLOAD_ICON = ["M12 3v12", "M7 10l5 5 5-5", "M5 21h14"];
  var GOOGLE_AI_ANSWER = '[data-container-id="main-col"], [data-container-id="model-response-placeholder"]';
  function start() {
    const pill = createFloatingButton({
      id: "ai-chat-export-button",
      label: "Export",
      title: "Export this chat",
      icon: createIcon(DOWNLOAD_ICON, 16),
      positionKey: "ace.buttonPosition",
      onClick: openExportDialog
    });
    const isGoogle = location.hostname === "www.google.com";
    const update = () => {
      pill.attach();
      pill.setVisible(Boolean(detectParser()) && (!isGoogle || Boolean(document.querySelector(GOOGLE_AI_ANSWER))));
    };
    update();
    onUrlChange(update);
    observe(document.body, debounce(update, 250), { childList: true, subtree: isGoogle });
  }
  if (!window.__aiChatExportUserscript) {
    window.__aiChatExportUserscript = true;
    start();
    console.info(`[${"AI-Chat-Export"}] v${"0.1.0"} loaded`);
  }
})();
