import { expect, test } from 'vitest';
import Majiang from '@aqz/fever-majiang-core/three-player';

// Deal and play a complete hand using only the tiles from a real three-seat wall.
// Specify the two waiting hands and/or the draws; leave the rest in a stable order.
function play({ rules, hands = [], draws, ron = false, honba = 0 }) {
    const config = Majiang.rule({ '場数': 0, '連荘方式': 0, ...rules });
    const wall = new Majiang.Shan(config);
    const pool = [...wall._pai].sort();
    const take = predicate => {
        const index = pool.findIndex(predicate);
        if (index < 0) throw new Error('Invalid test wall');
        return pool.splice(index, 1)[0];
    };
    const waiting = hands.flat().map(tile => take(p => p === tile));
    const turnTiles = draws.map(take);
    const otherHands = pool.splice(0, 39 - waiting.length);
    wall._pai = pool.concat([...otherHands, ...waiting, ...turnTiles].reverse());
    wall._baopai = [wall._pai[4]];
    wall._fubaopai = [wall._pai[9]];

    class FixedGame extends Majiang.Game {
        qipai() { super.qipai(wall); }
    }
    const players = [0, 1, 2].map(seat => ({
        action(event, reply) {
            if (event.zimo?.p) reply({ dapai: event.zimo.p + '_' });
            else if (ron && seat !== 0 && event.dapai) reply({ hule: true });
            else reply?.({});
        },
    }));
    const game = new FixedGame(players, () => {}, config);
    game._sync = true;
    game.kaiju(0);
    game.model.changbang = honba;
    for (let i = 0; i < 150 && game._status !== 'jieju'; i++) {
        if (ron && game._status === 'dapai') {
            expect(game.allow_hule(1)).toBe(true);
            expect(game.allow_hule(2)).toBe(true);
        }
        game.next();
        if (ron) expect(game._status).not.toBe('pingju');
    }
    expect(game._status).toBe('jieju');
    return game._paipu;
}

test.each([
    ['default double ron', {}, [1, 2]],
    ['head bump', { '最大同時和了数': 1 }, [1]],
])('%s settles only the eligible seats in turn order', (_, rules, expected) => {
    const result = play({
        rules, ron: true, draws: [p => p === 'z6'],
        hands: ['z5', 'z7'].map(z => [
            'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 's7', 's8', 's9', z, z, z, 'z6',
        ]),
    });
    const wins = result.log[0].filter(e => e.hule).map(e => e.hule);
    expect(wins.map(win => win.l)).toEqual(expected);
    expect(wins.every(win => win.baojia === 0 && win.defen > 0)).toBe(true);
    const amounts = wins.map(win => win.defen);
    const total = amounts.reduce((sum, value) => sum + value, 0);
    expect(result.defen).toEqual([35000 - total, 35000 + amounts[0], 35000 + (amounts[1] ?? 0)]);
});

test.each([0, 2])('dealer nagashi collects both simplified yakuman payments at %i honba', honba => {
    const result = play({
        rules: {
            '3p簡易スコア表': {
                oya: { ron: {}, tsumo: { 13: [24000] } },
                ko: { ron: {}, tsumo: { 13: [12000, 20000] } },
            },
        },
        honba,
        // Only the dealer discards exclusively terminals and honours.
        draws: Array.from({ length: 55 }, (_, i) => p => /^(z.|[mps][19])$/.test(p) === (i % 3 === 0)),
    });
    const payment = 24000 + honba * 1000;
    expect(result.log[0].at(-1).pingju).toMatchObject({
        name: '流し満貫', fenpei: [payment * 2, -payment, -payment],
    });
    expect(result.defen.reduce((a, b) => a + b, 0)).toBe(105000);
});
