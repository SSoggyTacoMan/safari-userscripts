// A white page with a toolbar, text and a picture, like Docs and Drive, and a page that Google already draws dark.
export const DOCS = 'https://docs.google.com';
export const DRIVE = 'https://drive.google.com';

const PICTURE =
  'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#e33"/></svg>');

const page = (background) => ({
  contentType: 'text/html; charset=utf-8',
  body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Untitled document</title><style>
  body { margin: 0; background: ${background}; color: #202124; font: 14px sans-serif }
  #toolbar { background: #edf2fa; padding: 8px }
</style></head><body><div id="toolbar"><button>Bold</button><input value="Arial"></div><p>Hello world</p><img id="picture" src="${PICTURE}" alt="picture"><iframe id="editor" src="/document/d/abc/edit/frame" style="width:300px;height:120px"></iframe></body></html>`
});

// Where you type in a document: a same-origin frame, like the editor in Docs.
export const FRAME_PAGE = {
  contentType: 'text/html; charset=utf-8',
  body: '<!doctype html><html><body><div id="text" contenteditable="true">type here</div></body></html>'
};

export const WHITE_PAGE = page('rgb(255, 255, 255)');
export const DARK_PAGE = page('rgb(31, 31, 31)');
