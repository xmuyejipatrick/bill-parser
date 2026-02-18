import express from 'express';
import cors from 'cors';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

const upload = multer({ dest: 'uploads/' });

app.get('/api/test', (req, res) => {
  console.log('测试端点被访问');
  res.json({ status: 'ok', message: '后端服务正常运行' });
});

function parseBillText(text) {
  process.stdout.write(`\n开始解析PDF文本，文本长度: ${text.length}\n`);
  const lines = text.split('\n');
  const transactions = [];
  
  const cardPattern = /\d{6}\d{6}(\d{4})附?/;
  const amountPattern = /([-−]?\d+\.\d{2})\s*\/\s*CNY\s*$/;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.length < 15) continue;
    
    const cardMatch = line.match(cardPattern);
    if (cardMatch) {
      const cardLast4 = cardMatch[1];
      
      let amountMatch = line.match(amountPattern);
      let currentLine = line;
      let nextLineIndex = i;
      
      if (!amountMatch) {
        for (let j = 1; j <= 3 && i + j < lines.length; j++) {
          const nextLine = lines[i + j].trim();
          amountMatch = nextLine.match(amountPattern);
          if (amountMatch) {
            currentLine = line + ' ' + nextLine;
            nextLineIndex = i + j;
            break;
          }
        }
      }
      
      if (amountMatch && cardLast4.length === 4) {
        let settAmountStr = amountMatch[1].replace('−', '-');
        let settAmount = parseFloat(settAmountStr);
        
        if (!isNaN(settAmount)) {
          transactions.push({
            cardLast4: cardLast4,
            transactionAmount: Math.abs(settAmount),
            settlementAmount: settAmount,
            type: settAmount < 0 ? '消费' : '退款',
            rawLine: currentLine
          });
          
          process.stdout.write(`✓ 匹配到交易: 卡号${cardLast4}, 入账金额${settAmount}\n`);
          
          if (nextLineIndex > i) {
            i = nextLineIndex;
          }
        }
      }
    }
  }
  
  process.stdout.write(`\n共解析到 ${transactions.length} 笔交易\n\n`);
  return transactions;
}

function generateStatistics(transactions) {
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

app.post('/api/upload', upload.array('pdfs'), async (req, res) => {
  try {
    const files = req.files;
    
    if (!files || files.length === 0) {
      return res.status(400).json({ error: '请上传PDF文件' });
    }
    
    process.stdout.write(`\n收到 ${files.length} 个PDF文件\n`);
    let allTransactions = [];
    
    for (const file of files) {
      const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
      process.stdout.write(`\n正在解析: ${fileName}\n`);
      const dataBuffer = fs.readFileSync(file.path);
      const data = await pdfParse(dataBuffer);
      
      process.stdout.write(`PDF文本预览 (前500字符):\n${data.text.substring(0, 500)}\n\n`);
      
      const transactions = parseBillText(data.text);
      
      process.stdout.write(`${fileName} 解析到 ${transactions.length} 笔交易\n`);
      
      transactions.forEach(trans => {
        trans.sourceFile = fileName;
      });
      
      allTransactions = allTransactions.concat(transactions);
      
      fs.unlinkSync(file.path);
    }
    
    const stats = generateStatistics(allTransactions);
    
    const fileStats = {};
    allTransactions.forEach(trans => {
      if (!fileStats[trans.sourceFile]) {
        fileStats[trans.sourceFile] = {};
      }
      if (!fileStats[trans.sourceFile][trans.cardLast4]) {
        fileStats[trans.sourceFile][trans.cardLast4] = {
          cardLast4: trans.cardLast4,
          totalExpense: 0,
          totalRefund: 0,
          expenseCount: 0,
          refundCount: 0
        };
      }
      
      const cardStat = fileStats[trans.sourceFile][trans.cardLast4];
      if (trans.type === '消费') {
        cardStat.totalExpense += trans.transactionAmount;
        cardStat.expenseCount++;
      } else {
        cardStat.totalRefund += trans.transactionAmount;
        cardStat.refundCount++;
      }
    });
    
    const fileStatsList = Object.keys(fileStats).map(fileName => ({
      fileName,
      cards: Object.values(fileStats[fileName])
    }));
    
    const totalExpense = Object.values(stats).reduce((sum, card) => sum + card.totalExpense, 0);
    const totalRefund = Object.values(stats).reduce((sum, card) => sum + card.totalRefund, 0);
    
    res.json({
      success: true,
      transactions: allTransactions,
      cardStats: Object.values(stats),
      fileStats: fileStatsList,
      summary: {
        totalExpense,
        totalRefund,
        netAmount: totalExpense - totalRefund,
        totalTransactions: allTransactions.length,
        filesProcessed: files.length
      }
    });
    
  } catch (error) {
    console.error('解析错误:', error);
    res.status(500).json({ error: '解析失败: ' + error.message });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
