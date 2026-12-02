import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface CsvReportRow {
  sku: string;
  name: string;
  category: string;
  quantity: number;
  lowStockThreshold: number;
  deficit: number;
  unitPrice: number;
  estimatedRestockValue: number;
  status: string;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'stockpilot' });
  });

  // Server-side RFC-4180 CSV report formatter with formula-injection sanitization
  app.post('/api/reports/export-csv', (req, res) => {
    try {
      const body = req.body as { title?: string; rows?: unknown };
      if (!body || !Array.isArray(body.rows)) {
        res.status(400).json({ error: 'Invalid report payload: rows array is required.' });
        return;
      }

      const safeRows: CsvReportRow[] = body.rows.slice(0, 5000).map((item: unknown) => {
        const r = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
        const quantity = Number.isFinite(Number(r.quantity)) ? Math.max(0, Math.trunc(Number(r.quantity))) : 0;
        const threshold = Number.isFinite(Number(r.lowStockThreshold)) ? Math.max(0, Math.trunc(Number(r.lowStockThreshold))) : 0;
        const unitPrice = Number.isFinite(Number(r.unitPrice)) ? Math.max(0, Number(r.unitPrice)) : 0;
        const deficit = Math.max(0, threshold - quantity);
        return {
          sku: typeof r.sku === 'string' ? r.sku.slice(0, 40) : '',
          name: typeof r.name === 'string' ? r.name.slice(0, 120) : '',
          category: typeof r.category === 'string' ? r.category.slice(0, 60) : '',
          quantity,
          lowStockThreshold: threshold,
          deficit,
          unitPrice,
          estimatedRestockValue: Number((deficit * unitPrice).toFixed(2)),
          status: typeof r.status === 'string' ? r.status.slice(0, 30) : '',
        };
      });

      const headers = [
        'SKU',
        'Product Name',
        'Category',
        'Current Quantity',
        'Low-Stock Threshold',
        'Shortfall Units',
        'Unit Price (USD)',
        'Est. Restock Value (USD)',
        'Status',
      ];

      const lines = [
        headers.map(escapeCsvCell).join(','),
        ...safeRows.map((row) =>
          [
            row.sku,
            row.name,
            row.category,
            row.quantity,
            row.lowStockThreshold,
            row.deficit,
            row.unitPrice.toFixed(2),
            row.estimatedRestockValue.toFixed(2),
            row.status,
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];

      const csvContent = lines.join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="stockpilot-low-stock-report.csv"');
      res.status(200).send(csvContent);
    } catch (err) {
      console.error('CSV export error:', err);
      res.status(500).json({ error: 'Failed to generate CSV report.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StockPilot server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StockPilot server:', err);
  process.exit(1);
});
