/**
 * 事件标准化和 TimelineBuilder 单元测试
 */

import { TimelineBuilder } from '../index';
import { normalizeTransfusionRecord, normalizeLabResult, normalizeNursingRecord } from '../event_normalizer';

describe('normalizeTransfusionRecord', () => {
  test('标准化有效输血记录', () => {
    const record = {
      patient_id: 'P001',
      transfusion_id: 'T001',
      start_time: '2024-03-20 10:00:00',
      end_time: '2024-03-20 12:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '200',
      reaction_recorded: 'false',
    };

    const result = normalizeTransfusionRecord(record);

    expect(result).not.toBeNull();
    expect(result?.patientId).toBe('P001');
    expect(result?.transfusionId).toBe('T001');
    expect(result?.startTime.getHours()).toBe(10);
    expect(result?.endTime.getHours()).toBe(12);
    expect(result?.bloodProduct).toBe('红细胞悬液');
    expect(result?.volumeMl).toBe(200);
    expect(result?.reactionRecorded).toBe(false);
  });

  test('处理反应记录', () => {
    const record = {
      patient_id: 'P001',
      transfusion_id: 'T001',
      start_time: '2024-03-20 10:00:00',
      end_time: '2024-03-20 12:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '200',
      reaction_recorded: 'true',
      reaction_time: '2024-03-20 11:00:00',
      reaction_type: '发热',
    };

    const result = normalizeTransfusionRecord(record);

    expect(result?.reactionRecorded).toBe(true);
    expect(result?.reactionType).toBe('发热');
  });

  test('缺少时间字段返回 null', () => {
    const record = {
      patient_id: 'P001',
      transfusion_id: 'T001',
      blood_product: '红细胞悬液',
    };

    expect(normalizeTransfusionRecord(record)).toBeNull();
  });
});

describe('normalizeLabResult', () => {
  test('标准化有效检验记录', () => {
    const record = {
      patient_id: 'P001',
      specimen_id: 'L001',
      test_item: '血红蛋白',
      specimen_time: '2024-03-20 09:00:00',
      result_time: '2024-03-20 10:30:00',
      result_value: '120',
      result_unit: 'g/L',
      abnormal_flag: 'false',
    };

    const result = normalizeLabResult(record);

    expect(result).not.toBeNull();
    expect(result?.patientId).toBe('P001');
    expect(result?.specimenId).toBe('L001');
    expect(result?.testItem).toBe('血红蛋白');
    expect(result?.resultValue).toBe('120');
    expect(result?.abnormalFlag).toBe(false);
  });

  test('异常标志检测', () => {
    const record = {
      patient_id: 'P001',
      specimen_id: 'L001',
      test_item: '血红蛋白',
      specimen_time: '2024-03-20 09:00:00',
      result_time: '2024-03-20 10:30:00',
      result_value: '80',
      result_unit: 'g/L',
      abnormal_flag: 'L',
    };

    const result = normalizeLabResult(record);
    expect(result?.abnormalFlag).toBe(true);
  });
});

describe('normalizeNursingRecord', () => {
  test('标准化有效护理记录', () => {
    const record = {
      patient_id: 'P001',
      record_id: 'N001',
      event_type: '体温测量',
      event_time: '2024-03-20 08:00:00',
      description: '患者体温正常',
    };

    const result = normalizeNursingRecord(record);

    expect(result).not.toBeNull();
    expect(result?.patientId).toBe('P001');
    expect(result?.recordId).toBe('N001');
    expect(result?.eventType).toBe('体温测量');
  });
});

describe('TimelineBuilder', () => {
  test('创建 TimelineBuilder 实例', () => {
    const builder = new TimelineBuilder();
    expect(builder).toBeInstanceOf(TimelineBuilder);
  });

  test('添加输血记录', () => {
    const builder = new TimelineBuilder();
    const records = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];

    builder.addTransfusionRecords(records);
    expect(builder.getEventCount()).toBe(1);
  });

  test('添加检验记录', () => {
    const builder = new TimelineBuilder();
    const records = [
      {
        patient_id: 'P001',
        specimen_id: 'L001',
        test_item: '血红蛋白',
        specimen_time: '2024-03-20 09:00:00',
        result_time: '2024-03-20 10:30:00',
        result_value: '120',
        result_unit: 'g/L',
        abnormal_flag: 'false',
      },
    ];

    builder.addLabResults(records);
    expect(builder.getEventCount()).toBe(1);
  });

  test('按患者ID获取事件', () => {
    const builder = new TimelineBuilder();
    const records1 = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];
    const records2 = [
      {
        patient_id: 'P002',
        transfusion_id: 'T002',
        start_time: '2024-03-20 11:00:00',
        end_time: '2024-03-20 13:00:00',
        blood_product: '血浆',
        volume_ml: '150',
        reaction_recorded: 'false',
      },
    ];

    builder.addTransfusionRecords(records1);
    builder.addTransfusionRecords(records2);

    const p001Events = builder.getEventsByPatient('P001');
    expect(p001Events.length).toBe(1);
    expect(p001Events[0].patientId).toBe('P001');
  });

  test('按事件类型获取事件', () => {
    const builder = new TimelineBuilder();
    const transfusionRecords = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];
    const labRecords = [
      {
        patient_id: 'P001',
        specimen_id: 'L001',
        test_item: '血红蛋白',
        specimen_time: '2024-03-20 09:00:00',
        result_time: '2024-03-20 10:30:00',
        result_value: '120',
        result_unit: 'g/L',
        abnormal_flag: 'false',
      },
    ];

    builder.addTransfusionRecords(transfusionRecords);
    builder.addLabResults(labRecords);

    const transfusionEvents = builder.getEventsByType('transfusion');
    const labEvents = builder.getEventsByType('lab');

    expect(transfusionEvents.length).toBe(1);
    expect(labEvents.length).toBe(1);
  });

  test('获取各类型事件数量', () => {
    const builder = new TimelineBuilder();
    const transfusionRecords = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];
    const labRecords = [
      {
        patient_id: 'P001',
        specimen_id: 'L001',
        test_item: '血红蛋白',
        specimen_time: '2024-03-20 09:00:00',
        result_time: '2024-03-20 10:30:00',
        result_value: '120',
        result_unit: 'g/L',
        abnormal_flag: 'false',
      },
      {
        patient_id: 'P001',
        specimen_id: 'L002',
        test_item: '血小板',
        specimen_time: '2024-03-20 09:00:00',
        result_time: '2024-03-20 10:30:00',
        result_value: '200',
        result_unit: 'g/L',
        abnormal_flag: 'false',
      },
    ];

    builder.addTransfusionRecords(transfusionRecords);
    builder.addLabResults(labRecords);

    const counts = builder.getEventCountByType();
    expect(counts.transfusion).toBe(1);
    expect(counts.lab).toBe(2);
    expect(counts.nursing).toBe(0);
  });

  test('获取患者ID列表', () => {
    const builder = new TimelineBuilder();
    const records1 = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];
    const records2 = [
      {
        patient_id: 'P002',
        transfusion_id: 'T002',
        start_time: '2024-03-20 11:00:00',
        end_time: '2024-03-20 13:00:00',
        blood_product: '血浆',
        volume_ml: '150',
        reaction_recorded: 'false',
      },
    ];

    builder.addTransfusionRecords(records1);
    builder.addTransfusionRecords(records2);

    const patientIds = builder.getPatientIds();
    expect(patientIds.length).toBe(2);
    expect(patientIds).toContain('P001');
    expect(patientIds).toContain('P002');
  });

  test('清空所有事件', () => {
    const builder = new TimelineBuilder();
    const records = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];

    builder.addTransfusionRecords(records);
    expect(builder.getEventCount()).toBe(1);

    builder.clear();
    expect(builder.getEventCount()).toBe(0);
  });

  test('事件自动排序', () => {
    const builder = new TimelineBuilder();
    const records1 = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 14:00:00',
        end_time: '2024-03-20 16:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
    ];
    const records2 = [
      {
        patient_id: 'P001',
        specimen_id: 'L001',
        test_item: '血红蛋白',
        specimen_time: '2024-03-20 10:00:00',
        result_time: '2024-03-20 10:30:00',
        result_value: '120',
        result_unit: 'g/L',
        abnormal_flag: 'false',
      },
    ];

    builder.addTransfusionRecords(records1);
    builder.addLabResults(records2);

    const events = builder.getEvents();
    expect(events[0].eventType).toBe('lab'); // 10:00 早于 14:00
    expect(events[1].eventType).toBe('transfusion');
  });

  test('时间范围内事件查询', () => {
    const builder = new TimelineBuilder();
    const records = [
      {
        patient_id: 'P001',
        transfusion_id: 'T001',
        start_time: '2024-03-20 10:00:00',
        end_time: '2024-03-20 12:00:00',
        blood_product: '红细胞悬液',
        volume_ml: '200',
        reaction_recorded: 'false',
      },
      {
        patient_id: 'P001',
        specimen_id: 'L001',
        test_item: '血红蛋白',
        specimen_time: '2024-03-20 08:00:00',
        result_time: '2024-03-20 08:30:00',
        result_value: '120',
        result_unit: 'g/L',
        abnormal_flag: 'false',
      },
    ];

    builder.addTransfusionRecords([records[0]]);
    builder.addLabResults([records[1]]);

    const startTime = new Date('2024-03-20 09:00:00');
    const endTime = new Date('2024-03-20 13:00:00');

    const inRange = builder.getEventsInRange(startTime, endTime);
    expect(inRange.length).toBe(1);
    expect(inRange[0].eventType).toBe('transfusion');
  });
});
