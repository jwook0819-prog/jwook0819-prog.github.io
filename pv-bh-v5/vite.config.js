import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// rapier3d-compat 은 wasm(3MB)을 base64 문자열로 JS 안에 넣어 둬서 JS 파싱·다운로드가 4.4MB 가 된다.
// 이 플러그인은 그 base64 를 떼어 내고, wasm 을 별도 파일(?url)로 내려받아 초기화하게 바꾼다.
const RAPIER_WASM = resolve('node_modules/@dimforge/rapier3d-compat/dist/rapier_wasm3d_bg.wasm').replace(/\\/g, '/');
function rapierExternalWasm() {
  return {
    name: 'rapier-external-wasm',
    enforce: 'pre',
    transform(code, id) {
      if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs/.test(id)) return null;
      const re = /module_or_path:\s*(\w+)\.toByteArray\("[A-Za-z0-9+/=]+"\)(?:\.buffer)?/;
      if (!re.test(code)) {
        this.error('rapier-external-wasm: base64 패턴을 찾지 못함 (rapier 버전이 바뀌었는지 확인)');
      }
      const out = code.replace(re, 'module_or_path:fetch(__rapierWasmUrl).then((r)=>r.arrayBuffer())');
      return { code: `import __rapierWasmUrl from ${JSON.stringify(RAPIER_WASM + '?url')};\n` + out, map: null };
    },
  };
}

// 아이폰 테스트용 Cloudflare 터널(*.trycloudflare.com) 주소로 들어오는 접속을 허용한다
export default defineConfig({
  plugins: [rapierExternalWasm()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
  preview: { allowedHosts: ['.trycloudflare.com'] },
});