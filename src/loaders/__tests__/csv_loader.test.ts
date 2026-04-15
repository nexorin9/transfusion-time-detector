import { parseCSV, detectDataType } from '../csv_loader.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('CSV Loader', () => {
  const testDataDir = path.join(__dirname, '..', '..', '..', 'data');

  describe('parseCSV', () => {
    it('应该正确解析输血记录 CSV 文件', async () => {
      const filePath = path.join(testDataDir, 'transfusion_records.csv');
      const records = await parseCSV(filePath);

      expect(records.length).toBeGreaterThan(0);
      expect(records[0]).toHaveProperty('patient_id');
      expect(records[0]).toHaveProperty('transfusion_id');
      expect(records[0]).toHaveProperty('start_time');
      expect(records[0]).toHaveProperty('blood_product');
    });

    it('应该正确解析检验结果 CSV 文件', async () => {
      const filePath = path.join(testDataDir, 'lab_results.csv');
      const records = await parseCSV(filePath);

      expect(records.length).toBeGreaterThan(0);
      expect(records[0]).toHaveProperty('patient_id');
      expect(records[0]).toHaveProperty('specimen_id');
      expect(records[0]).toHaveProperty('test_item');
    });

    it('应该正确解析护理记录 CSV 文件', async () => {
      const filePath = path.join(testDataDir, 'nursing_records.csv');
      const records = await parseCSV(filePath);

      expect(records.length).toBeGreaterThan(0);
      expect(records[0]).toHaveProperty('patient_id');
      expect(records[0]).toHaveProperty('record_id');
      expect(records[0]).toHaveProperty('event_type');
    });
  });

  describe('detectDataType', () => {
    it('应该正确识别输血记录类型', () => {
      const headers = ['patient_id', 'transfusion_id', 'start_time', 'end_time', 'blood_product'];
      const result = detectDataType('transfusion_records.csv', headers);
      expect(result).toBe('transfusion');
    });

    it('应该正确识别检验记录类型', () => {
      const headers = ['patient_id', 'specimen_id', 'test_item', 'specimen_time'];
      const result = detectDataType('lab_results.csv', headers);
      expect(result).toBe('lab');
    });

    it('应该正确识别护理记录类型', () => {
      const headers = ['patient_id', 'record_id', 'event_type', 'event_time'];
      const result = detectDataType('nursing_records.csv', headers);
      expect(result).toBe('nursing');
    });

    it('应该对未知类型返回 unknown', () => {
      const headers = ['id', 'name', 'value'];
      const result = detectDataType('unknown.csv', headers);
      expect(result).toBe('unknown');
    });
  });
});
