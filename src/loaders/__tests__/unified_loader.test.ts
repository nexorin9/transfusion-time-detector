import { loadDataFiles, loadConfig } from '../index.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Unified Loader', () => {
  const testDataDir = path.join(__dirname, '..', '..', '..', 'data');

  describe('loadDataFiles', () => {
    it('应该加载所有数据文件并分类', async () => {
      const result = await loadDataFiles(testDataDir);

      expect(result.transfusion.length).toBeGreaterThan(0);
      expect(result.lab.length).toBeGreaterThan(0);
      expect(result.nursing.length).toBeGreaterThan(0);
      expect(result.config).not.toBeNull();
    });

    it('应该正确加载输血记录', async () => {
      const result = await loadDataFiles(testDataDir);

      const transfusion = result.transfusion;
      expect(transfusion.length).toBeGreaterThan(0);
      expect(transfusion[0]).toHaveProperty('patient_id');
      expect(transfusion[0]).toHaveProperty('transfusion_id');
      expect(transfusion[0]).toHaveProperty('blood_product');
    });

    it('应该正确加载检验记录', async () => {
      const result = await loadDataFiles(testDataDir);

      const lab = result.lab;
      expect(lab.length).toBeGreaterThan(0);
      expect(lab[0]).toHaveProperty('patient_id');
      expect(lab[0]).toHaveProperty('specimen_id');
      expect(lab[0]).toHaveProperty('test_item');
    });

    it('应该正确加载护理记录', async () => {
      const result = await loadDataFiles(testDataDir);

      const nursing = result.nursing;
      expect(nursing.length).toBeGreaterThan(0);
      expect(nursing[0]).toHaveProperty('patient_id');
      expect(nursing[0]).toHaveProperty('record_id');
      expect(nursing[0]).toHaveProperty('event_type');
    });

    it('应该正确加载配置', async () => {
      const result = await loadDataFiles(testDataDir);

      expect(result.config).not.toBeNull();
      expect(result.config?.time_windows?.specimen_after_transfusion_min).toBe(30);
    });
  });

  describe('loadConfig', () => {
    it('应该正确加载 JSON 配置文件', async () => {
      const configPath = path.join(testDataDir, 'sample_config.json');
      const config = await loadConfig(configPath);

      expect(config).toHaveProperty('time_windows');
      expect(config.time_windows).toHaveProperty('specimen_after_transfusion_min');
    });
  });
});
