import React, { useState } from 'react';
import { Upload, FileText, TrendingDown, TrendingUp, CreditCard, DollarSign } from 'lucide-react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import './App.css';

const COLORS = ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b', '#fa709a'];

function App() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedCard, setSelectedCard] = useState('all');

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      alert('请选择PDF文件');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    files.forEach(file => {
      formData.append('pdfs', file);
    });

    console.log('开始上传', files.length, '个文件');

    try {
      const response = await fetch('http://localhost:3001/api/upload', {
        method: 'POST',
        body: formData,
      });

      console.log('响应状态:', response.status);
      
      const data = await response.json();
      console.log('响应数据:', data);
      
      if (data.success) {
        console.log('解析成功，交易数量:', data.transactions.length);
        setResult(data);
      } else {
        console.error('解析失败:', data.error);
        alert('解析失败: ' + data.error);
      }
    } catch (error) {
      console.error('上传错误:', error);
      alert('上传失败: ' + error.message + '\n请确保后端服务正在运行');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return `¥${amount.toFixed(2)}`;
  };

  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <FileText size={40} />
          <h1>PDF账单解析工具</h1>
          <p>上传银行账单PDF，自动解析交易记录并生成统计报告</p>
        </header>

        <div className="upload-section">
          <div className="upload-box">
            <Upload size={48} />
            <h3>选择PDF文件</h3>
            <input
              type="file"
              accept=".pdf"
              multiple
              onChange={handleFileChange}
              id="file-input"
            />
            <p className="hint-text">⚠️ 仅支持中国农业银行信用卡电子账单</p>
            {files.length > 0 && (
              <div className="file-list">
                <p>已选择 {files.length} 个文件:</p>
                <ul>
                  {files.map((file, index) => (
                    <li key={index}>{file.name}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="btn-group">
              <label htmlFor="file-input" className="btn btn-secondary">
                选择文件
              </label>
              <button
                onClick={handleUpload}
                disabled={loading || files.length === 0}
                className="btn btn-primary"
              >
                {loading ? '解析中...' : '开始解析'}
              </button>
            </div>
          </div>
        </div>

        {result && (
          <div className="results">
            <div className="summary-cards">
              <div className="card">
                <div className="card-icon expense">
                  <TrendingDown size={24} />
                </div>
                <div className="card-content">
                  <h4>总消费</h4>
                  <p className="amount">{formatCurrency(result.summary.totalExpense)}</p>
                </div>
              </div>

              <div className="card">
                <div className="card-icon refund">
                  <TrendingUp size={24} />
                </div>
                <div className="card-content">
                  <h4>总退款</h4>
                  <p className="amount">{formatCurrency(result.summary.totalRefund)}</p>
                </div>
              </div>

              <div className="card">
                <div className="card-icon net">
                  <DollarSign size={24} />
                </div>
                <div className="card-content">
                  <h4>净支出</h4>
                  <p className="amount">{formatCurrency(result.summary.netAmount)}</p>
                </div>
              </div>

              <div className="card">
                <div className="card-icon total">
                  <CreditCard size={24} />
                </div>
                <div className="card-content">
                  <h4>交易笔数</h4>
                  <p className="amount">{result.summary.totalTransactions}</p>
                </div>
              </div>
            </div>

            <div className="filter-section">
              <label htmlFor="card-filter">筛选卡号：</label>
              <select 
                id="card-filter" 
                value={selectedCard} 
                onChange={(e) => setSelectedCard(e.target.value)}
                className="card-filter"
              >
                <option value="all">全部卡号</option>
                {result.cardStats.map(card => (
                  <option key={card.cardLast4} value={card.cardLast4}>
                    {card.cardLast4}
                  </option>
                ))}
              </select>
            </div>

            <div className="charts-section">
              <div className="chart-card">
                <h3>各卡消费统计</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={result.cardStats}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="cardLast4" />
                    <YAxis />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Legend />
                    <Bar dataKey="totalExpense" fill="#f093fb" name="消费" />
                    <Bar dataKey="totalRefund" fill="#43e97b" name="退款" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-card">
                <h3>消费占比</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={result.cardStats}
                      dataKey="totalExpense"
                      nameKey="cardLast4"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label={(entry) => `${entry.cardLast4}: ${formatCurrency(entry.totalExpense)}`}
                    >
                      {result.cardStats.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="table-section">
              <h3>卡号统计详情</h3>
              <table className="stats-table">
                <thead>
                  <tr>
                    <th>卡号后四位</th>
                    <th>消费笔数</th>
                    <th>消费总额</th>
                    <th>退款笔数</th>
                    <th>退款总额</th>
                    <th>净支出</th>
                  </tr>
                </thead>
                <tbody>
                  {result.cardStats.map((card, index) => (
                    <tr key={index}>
                      <td><strong>{card.cardLast4}</strong></td>
                      <td>{card.expenseCount}</td>
                      <td className="expense">{formatCurrency(card.totalExpense)}</td>
                      <td>{card.refundCount}</td>
                      <td className="refund">{formatCurrency(card.totalRefund)}</td>
                      <td className={card.netAmount < 0 ? 'expense' : 'refund'}>
                        {formatCurrency(Math.abs(card.netAmount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.fileStats && result.fileStats.length > 0 && (
              <div className="table-section">
                <h3>按文件统计</h3>
                {result.fileStats.map((fileStat, idx) => (
                  <div key={idx} className="file-stat-section">
                    <h4>{fileStat.fileName}</h4>
                    <table className="stats-table">
                      <thead>
                        <tr>
                          <th>卡号后四位</th>
                          <th>消费笔数</th>
                          <th>消费总额</th>
                          <th>退款笔数</th>
                          <th>退款总额</th>
                          <th>净支出</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fileStat.cards.map((card, cardIdx) => (
                          <tr key={cardIdx}>
                            <td>{card.cardLast4}</td>
                            <td>{card.expenseCount}</td>
                            <td className="expense">{formatCurrency(card.totalExpense)}</td>
                            <td>{card.refundCount}</td>
                            <td className="refund">{formatCurrency(card.totalRefund)}</td>
                            <td className="net">{formatCurrency(card.totalExpense - card.totalRefund)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

            <div className="table-section">
              <h3>交易明细</h3>
              <table className="transactions-table">
                <thead>
                  <tr>
                    <th>序号</th>
                    <th>来源文件</th>
                    <th>卡号后四位</th>
                    <th>交易金额</th>
                    <th>入账金额</th>
                    <th>类型</th>
                  </tr>
                </thead>
                <tbody>
                  {result.transactions
                    .filter(trans => selectedCard === 'all' || trans.cardLast4 === selectedCard)
                    .map((trans, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{trans.sourceFile}</td>
                      <td>{trans.cardLast4}</td>
                      <td>{formatCurrency(trans.transactionAmount)}</td>
                      <td className={trans.type === '消费' ? 'expense' : 'refund'}>
                        {formatCurrency(trans.settlementAmount)}
                      </td>
                      <td>
                        <span className={`badge ${trans.type === '消费' ? 'badge-expense' : 'badge-refund'}`}>
                          {trans.type}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
