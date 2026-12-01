import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

for (const yielded of [false, true]) {
    test(`legacy generation lifecycle respects Studio ownership: ${yielded}`, () => {
        let extension;
        const context = vm.createContext({
            YIELD_GENERATION: yielded,
            app: {registerExtension: value => {extension = value;}, api: {addEventListener() {}}},
            setInterval() {},
        });
        const source = readFileSync(new URL('../web/libtv_panel.js', import.meta.url), 'utf8')
            .replace(/^import[\s\S]*?;\r?\n/gm, '');
        vm.runInContext(source, context);
        for (const type of ['DAELAB.LibTV.VideoGenerate', 'DAELAB.LibTV.StoryboardBatch', 'DAELAB.VideoGenerate']) {
            class Node {}
            const restored = () => {};
            Node.prototype.onConfigure = restored;
            extension.beforeRegisterNodeDef(Node, {name: type});
            const owned = type === 'DAELAB.LibTV.StoryboardBatch' || (type === 'DAELAB.LibTV.VideoGenerate' && !yielded);
            assert.equal(Node.prototype.onConfigure !== restored, owned, type);
            assert.equal(typeof Node.prototype.onRemoved === 'function', owned, type);
        }
    });
}
