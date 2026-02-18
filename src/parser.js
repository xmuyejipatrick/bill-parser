import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';

export async function parseBillPDF(pdfPath) {
  const dataBuffer = fs.readFileSync(pdfPath);
  const data = await pdfParse(dataBuffer);
  
  const text = data.text;
  const lines = text.split('\n');
  
  const transactions = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    const cardPattern = /(\d{4}附?)\s+.*?(-?\d+\.?\d*)\s*\/CNY\s+(-?\d+\.?\d*)\s*\/CNY/;
    const match = line.match(cardPattern);
    
    if (match) {
      const cardLast4 = match[1].replace('附', '');
      const tranAmount = parseFloat(match[2]);
      const settAmount = parseFloat(match[3]);
      
      transactions.push({
        cardLast4: cardLast4,
        transactionAmount: tranAmount,
        settlementAmount: settAmount,
        type: settAmount < 0 ? '消费' : '退款',
        rawLine: line
      });
    }
  }
  
  return transactions;
}

export function generateStatistics(transactions) {
  const cardStats = {};
  
  transactions.forEach(trans => {
    if (!cardStats[trans.cardLast4]) {
      cardStats[trans.cardLast4] = {
        cardLast4: trans.cardLast4,
        totalExpense: 0,
        totalRefund: 0,
        expenseCount: 0,
        refundCount: 0,
        transactions: []
      };
    }
    
    const card = cardStats[trans.cardLast4];
    card.transactions.push(trans);
    
    if (trans.settlementAmount < 0) {
      card.totalExpense += Math.abs(trans.settlementAmount);
      card.expenseCount++;
    } else {
      card.totalRefund += trans.settlementAmount;
      card.refundCount++;
    }
  });
  
  Object.keys(cardStats).forEach(cardNum => {
    const card = cardStats[cardNum];
    card.netAmount = card.totalRefund - card.totalExpense;
  });
  
  return cardStats;
}

export function printStatistics(cardStats) {
  console.log('\n=== 账单统计报告 ===\n');
  
  Object.keys(cardStats).sort().forEach(cardNum => {
    const card = cardStats[cardNum];
    console.log(`卡号后四位: ${card.cardLast4}`);
    console.log(`  消费: ${card.expenseCount}笔, 总计: ¥${card.totalExpense.toFixed(2)}`);
    console.log(`  退款: ${card.refundCount}笔, 总计: ¥${card.totalRefund.toFixed(2)}`);
    console.log(`  净支出: ¥${card.netAmount.toFixed(2)}`);
    console.log('');
  });
  
  const totalExpense = Object.values(cardStats).reduce((sum, card) => sum + card.totalExpense, 0);
  const totalRefund = Object.values(cardStats).reduce((sum, card) => sum + card.totalRefund, 0);
  
  console.log('=== 总计 ===');
  console.log(`总消费: ¥${totalExpense.toFixed(2)}`);
  console.log(`总退款: ¥${totalRefund.toFixed(2)}`);
  console.log(`净支出: ¥${(totalExpense - totalRefund).toFixed(2)}`);
}

if (process.argv[2]) {
  const pdfPath = process.argv[2];
  
  if (!fs.existsSync(pdfPath)) {
    console.error(`文件不存在: ${pdfPath}`);
    process.exit(1);
  }
  
  parseBillPDF(pdfPath)
    .then(transactions => {
      console.log(`\n解析到 ${transactions.length} 笔交易:\n`);
      
      transactions.forEach((trans, index) => {
        console.log(`${index + 1}. 卡号:${trans.cardLast4} | 金额:${trans.settlementAmount} CNY | ${trans.type}`);
      });
      
      const stats = generateStatistics(transactions);
      printStatistics(stats);
    })
    .catch(err => {
      console.error('解析失败:', err);
    });
}
