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

const payroll={coins:20.5,pigLife:{residents:{1:{coins:10.5,xp:0}}}};
const payId='30000000-0000-4000-8000-000000000011';
const grant=PigLife.awardWallet(payroll,pig,8,'wage',payId);
assert.equal(grant.walletAfter,18.5);assert.equal(payroll.coins,12.5);
assert.equal(PigLife.wallet(payroll,pig).openingBalance,10.5);
assert.equal(PigLife.awardWallet(payroll,pig,8,'wage',payId).id,payId);
assert.equal(PigLife.awardWallet(payroll,pig,9,'wage',payId),null);
assert.equal(payroll.coins,12.5,'retries never debit the town twice');
assert.equal(PigLife.awardWallet(payroll,pig,13,'wage'),null,'payroll cannot go negative');
const prize=PigLife.awardWallet(payroll,pig,3,'reward');assert.equal(prize.walletAfter,21.5);assert.equal(payroll.coins,12.5,'rewards are separate issuance');
const payProfile=PigLife.profile(payroll,pig.id);payProfile.coins+=1;
assert.equal(PigLife.awardWallet(payroll,pig,2,'reward'),null,'do not overwrite a stale wallet balance');
payProfile.coins=21.5;
const cloudGrant={operation_id:'30000000-0000-4000-8000-000000000012',pig_tracking_id:pig.trackingId,kind:'wage',amount:5,
  profile_coins_after:26.5,town_coins_after:7.5,pay_day:2,today_pay_after:5};
assert.equal(PigLife.receiveWalletGrant(payroll,pig,cloudGrant,2).replayed,false);
assert.equal(payroll.coins,7.5);assert.equal(payProfile.coins,26.5);assert.equal(payProfile.todayPay,5);
assert.equal(PigLife.receiveWalletGrant(payroll,pig,cloudGrant,2).replayed,true);
assert.equal(payroll.coins,7.5);assert.equal(payProfile.todayPay,5);
assert.equal(PigLife.receiveWalletGrant(payroll,pig,{...cloudGrant,amount:6},2),null);
assert.equal(PigLife.receiveWalletGrant(payroll,pig,{...cloudGrant,operation_id:'30000000-0000-4000-8000-000000000013',town_coins_after:100},2),null);
assert.equal(payroll.coins,7.5);assert.equal(payProfile.coins,26.5);

console.log('resident wallet: opening balance, wage/reward, spending and replay identity passed');
