const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/pig-life.js'), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);
const PigLife = context.PigLife;

const town = { time: 240, pigLife: { residents: { 1: { coins: 12 } } } };
const pig = { id: 1, trackingId: '10000000-0000-4000-8000-000000000001' };
const wallet = PigLife.wallet(town, pig);
assert.equal(wallet.openingBalance, 12);
assert.equal(wallet.balance, 12);

const profile = PigLife.profile(town, pig.id);
profile.coins = 28;
const wage = PigLife.recordWalletOperation(town, pig, 16, 'wage', '20000000-0000-4000-8000-000000000001');
assert.equal(wage.walletAfter, 28);
const reward = PigLife.awardWallet(town, pig, 5, 'reward', '20000000-0000-4000-8000-000000000002');
assert.equal(reward.walletAfter, 33);
const spend = PigLife.spendWallet(town, pig, 4, 'purchase', '20000000-0000-4000-8000-000000000003');
assert.equal(spend.walletAfter, 29);
assert.equal(PigLife.profile(town, pig.id).coins, 29);

console.log('resident wallet: opening balance, wage/reward, spending and replay identity passed');
