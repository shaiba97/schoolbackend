import { ExamsService } from './exams.service';

const tenantId = '11111111-1111-4111-8111-111111111111';
const academicYearId = '22222222-2222-4222-8222-222222222222';

function makeTx(overrides: Record<string, unknown> = {}) {
  return {
    exam: { findMany: jest.fn() },
    examSubject: { findMany: jest.fn() },
    studentEnrollment: { findMany: jest.fn(), update: jest.fn() },
    examResult: { findMany: jest.fn() },
    student: { update: jest.fn() },
    ...overrides,
  } as never;
}

function setupService() {
  return new (ExamsService as any)({}, {}, {});
}

describe('processPromotionsIfTerminal', () => {
  it('promotes a passing student to the next grade', async () => {
    const tx: any = makeTx();
    tx.exam.findMany.mockResolvedValue([
      { id: 'exam-early', endsOn: new Date('2026-05-01') },
      { id: 'exam-last', endsOn: new Date('2026-06-30') },
    ]);
    tx.examSubject.findMany.mockResolvedValue([
      {
        id: 'es-1',
        passingMarks: 50,
        classSubject: { classId: 'class-1' },
      },
    ]);
    tx.studentEnrollment.findMany.mockResolvedValue([
      {
        id: 'enr-1',
        status: 'ACTIVE',
        student: {
          id: 'st-1',
          grade: 1,
          educationLevel: 'SECONDARY',
          status: 'ACTIVE',
          isTransferred: false,
          metadata: {},
        },
      },
    ]);
    tx.examResult.findMany.mockResolvedValue([
      { examSubjectId: 'es-1', studentId: 'st-1', marks: 60 },
    ]);
    const service = setupService();

    await service.processPromotionsIfTerminal(
      tx,
      tenantId,
      'exam-last',
      academicYearId,
    );

    expect(tx.student.update).toHaveBeenCalled();
    const data = tx.student.update.mock.calls[0][0].data;
    expect(data.grade).toBe(2);
    expect(data.educationLevel).toBe('SECONDARY');
    expect(tx.studentEnrollment.update).not.toHaveBeenCalled();
  });

  it('repeats a failing student (grade unchanged)', async () => {
    const tx: any = makeTx();
    tx.exam.findMany.mockResolvedValue([
      { id: 'exam-early', endsOn: new Date('2026-05-01') },
      { id: 'exam-last', endsOn: new Date('2026-06-30') },
    ]);
    tx.examSubject.findMany.mockResolvedValue([
      {
        id: 'es-1',
        passingMarks: 50,
        classSubject: { classId: 'class-1' },
      },
    ]);
    tx.studentEnrollment.findMany.mockResolvedValue([
      {
        id: 'enr-1',
        status: 'ACTIVE',
        student: {
          id: 'st-1',
          grade: 1,
          educationLevel: 'SECONDARY',
          status: 'ACTIVE',
          isTransferred: false,
          metadata: {},
        },
      },
    ]);
    tx.examResult.findMany.mockResolvedValue([
      { examSubjectId: 'es-1', studentId: 'st-1', marks: 10 },
    ]);
    const service = setupService();

    await service.processPromotionsIfTerminal(
      tx,
      tenantId,
      'exam-last',
      academicYearId,
    );

    expect(tx.student.update).toHaveBeenCalled();
    const data = tx.student.update.mock.calls[0][0].data;
    expect(data.grade).toBeUndefined();
    expect(data.educationLevel).toBeUndefined();
    expect(data.status).toBeUndefined();
    expect(tx.studentEnrollment.update).not.toHaveBeenCalled();
  });

  it('archives enrollment of a transferred student and skips promotion', async () => {
    const tx: any = makeTx();
    tx.exam.findMany.mockResolvedValue([
      { id: 'exam-early', endsOn: new Date('2026-05-01') },
      { id: 'exam-last', endsOn: new Date('2026-06-30') },
    ]);
    tx.examSubject.findMany.mockResolvedValue([
      {
        id: 'es-1',
        passingMarks: 50,
        classSubject: { classId: 'class-1' },
      },
    ]);
    tx.studentEnrollment.findMany.mockResolvedValue([
      {
        id: 'enr-1',
        status: 'ACTIVE',
        student: {
          id: 'st-1',
          grade: 1,
          educationLevel: 'SECONDARY',
          status: 'TRANSFERRED',
          isTransferred: true,
          metadata: {},
        },
      },
    ]);
    tx.examResult.findMany.mockResolvedValue([
      { examSubjectId: 'es-1', studentId: 'st-1', marks: 90 },
    ]);
    const service = setupService();

    await service.processPromotionsIfTerminal(
      tx,
      tenantId,
      'exam-last',
      academicYearId,
    );

    expect(tx.student.update).not.toHaveBeenCalled();
    expect(tx.studentEnrollment.update).toHaveBeenCalledWith({
      where: { id: 'enr-1' },
      data: { status: 'COMPLETED' },
    });
  });

  it('does nothing when the published exam is not the terminal one', async () => {
    const tx: any = makeTx();
    tx.exam.findMany.mockResolvedValue([
      { id: 'exam-early', endsOn: new Date('2026-05-01') },
      { id: 'exam-last', endsOn: new Date('2026-06-30') },
    ]);
    const service = setupService();

    await service.processPromotionsIfTerminal(
      tx,
      tenantId,
      'exam-early',
      academicYearId,
    );

    expect(tx.examSubject.findMany).not.toHaveBeenCalled();
    expect(tx.studentEnrollment.findMany).not.toHaveBeenCalled();
  });
});
