const fs = require('fs');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '../booklet.js'), 'utf8');
eval(code);

const assert = (c, m) => { if (!c) throw new Error(m); };

try {
    const res3 = bookletOrder(3);
    assert(res3.length === 4 && res3[0] === null && res3[1] === 1 && res3[2] === 2 && res3[3] === 3, 'P=4 failed');
    
    const res8 = bookletOrder(8);
    assert(res8[0] === 8 && res8[1] === 1 && res8[2] === 2 && res8[3] === 7 && res8[4] === 6 && res8[5] === 3 && res8[6] === 4 && res8[7] === 5, 'P=8 failed');
    
    console.log('✅ bookletOrder tests passed');
} catch (e) {
    console.error('❌ Failed: ' + e.message);
    process.exit(1);
}