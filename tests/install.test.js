const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync(require.resolve('../static/install.js'), 'utf8');

for (const [userAgent, expected] of [
    ['Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0', /Ctrl\+D/],
    ['Linux Zen/1.0', /Ctrl\+D/],
    ['Macintosh Gecko/20100101 Firefox/145.0', /⌘D/],
    ['Windows NT 10.0 Gecko/20100101 Firefox/145.0', /address bar/],
    ['Android Gecko/145.0 Firefox/145.0', /Home screen/],
    ['Linux AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0 Safari/537.36', /In Chrome/],
    ['Unknown', /bookmark/],
]) {
    test('Install help for ' + userAgent, async () => {
        const elements = { install: {}, installButton: { setAttribute() {} }, installHelp: { hidden: true } };
        vm.runInNewContext(script, {
            navigator: { userAgent },
            document: {
                getElementById: id => elements[id],
                querySelector: () => ({ append() {} }),
                addEventListener() {},
            },
            window: { isSecureContext: true, addEventListener() {} },
            matchMedia: () => ({ matches: false, addEventListener() {} }),
        });
        await elements.installButton.onclick();
        assert.equal(elements.installHelp.hidden, false);
        assert.match(elements.installHelp.textContent, expected);
    });
}

test('homepage footer follows the current display mode even after installation', () => {
    const footer = {};
    let change;
    const display = { matches: false, addEventListener(_, fn) { change = fn; } };
    const navigator = { standalone: false };
    vm.runInNewContext(script, {
        navigator,
        localStorage: { getItem: () => '1', setItem() {} },
        document: {
            getElementById: () => ({}),
            querySelector: selector => selector === '.page-home footer' ? footer : { append() {} },
            addEventListener() {},
        },
        window: { isSecureContext: true, addEventListener() {} },
        matchMedia: () => display,
    });
    assert.equal(footer.hidden, false);
    display.matches = true;
    change();
    assert.equal(footer.hidden, true);
    display.matches = false;
    change();
    assert.equal(footer.hidden, false);
    navigator.standalone = true;
    change();
    assert.equal(footer.hidden, true);
});
