import fs from 'fs';
import path from 'path';
import { parseBillPDF, generateStatistics, printStatistics } from './parser.js';
import XLSX from 'xlsx';

async function batchParsePDFs(folderPath) {
  const files = fs.readdirSync(folderPath)
    .filter(file => file.toLowerCase().endsWith('.pdf'))
    .map(file => path.join(folderPath, file));
  
  if (files.length === 0) {
    console.error('未找到PDF文件');
    return;
  }
  
  console.log(`找到 ${files.length} 个PDF文件\n`);
  
  let allTransactions = [];
  
  for (const pdfPath of files) {
    console.log(`正在解析: ${path.basename(pdfPath)}`);
    try {
      const transactions = await parseBillPDF(pdfPath);
      console.log(`  - 解析到 ${transactions.length} 笔交易`);
      
      transactions.forEach(trans => {
        trans.sourceFile = path.basename(pdfPath);
      });
      
      allTransactions = allTransactions.concat(transactions);
    } catch (err) {
      console.error(`  - 解析失败: ${err.message}`);
    }
  }
  
  console.log(`\n总计解析 ${allTransactions.length} 笔交易\n`);
  
  const stats = generateStatistics(allTransactions);
  printStatistics(stats);
  
  exportToExcel(allTransactions, stats, folderPath);
  
  return { transactions: allTransactions, stats };
}

function exportToExcel(transactions, stats, folderPath) {
  const wb = XLSX.utils.book_new();
  
  const transData = transactions.map(trans => ({
    '来源文件': trans.sourceFile,
    '卡号后四位': trans.cardLast4,
    '交易金额': trans.transactionAmount,
    '入账金额': trans.settlementAmount,
    '类型': trans.type
  }));
  
  const ws1 = XLSX.utils.json_to_sheet(transData);
  XLSX.utils.book_append_sheet(wb, ws1, '交易明细');
  
  const statsData = Object.values(stats).map(card => ({
    '卡号后四位': card.cardLast4,
    '消费笔数': card.expenseCount,
    '消费总额': card.totalExpense.toFixed(2),
    '退款笔数': card.refundCount,
    '退款总额': card.totalRefund.toFixed(2),
    '净支出': card.netAmount.toFixed(2)
  }));
  
  const ws2 = XLSX.utils.json_to_sheet(statsData);
  XLSX.utils.book_append_sheet(wb, ws2, '卡号统计');
  
  const outputPath = path.join(folderPath, '账单统计报告.xlsx');
  XLSX.writeFile(wb, outputPath);
  
  console.log(`\nExcel报告已生成: ${outputPath}`);
}

const folderPath = process.argv[2] || './pdfs';

if (!fs.existsSync(folderPath)) {
  console.error(`文件夹不存在: ${folderPath}`);
  console.log('\n使用方法:');
  console.log('  node src/batchParser.js <PDF文件夹路径>');
  process.exit(1);
}

batchParsePDFs(folderPath);
