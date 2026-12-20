import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHallDto, UpdateHallDto } from './dto/hall.dto';

@Injectable()
export class HallsService {
  constructor(private prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.withTenantRead(tenantId, (tx) =>
      tx.hall.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async findOne(tenantId: string, id: string) {
    return this.prisma.withTenantRead(tenantId, async (tx) => {
      const hall = await tx.hall.findFirst({ where: { id, tenantId } });
      if (!hall) throw new NotFoundException('Hall not found');
      return hall;
    });
  }

  /**
   * Exam-room rules: a room may point at a tenant classroom, cannot take more
   * students per exam than that classroom's capacity, and its seating grid
   * must hold every seat it uses.
   */
  private async validateRoomSettings(
    tx: any,
    tenantId: string,
    merged: {
      capacity: number;
      classroomId?: string | null;
      seatsPerExam?: number | null;
      rows?: number | null;
      columns?: number | null;
    },
  ) {
    let classroomCapacity: number | null = null;
    if (merged.classroomId) {
      const classroom = await tx.schoolClass.findFirst({
        where: { id: merged.classroomId, tenantId },
        select: { id: true, capacity: true },
      });
      if (!classroom)
        throw new NotFoundException('Classroom not found in this tenant');
      classroomCapacity = classroom.capacity ?? null;
    }
    if (merged.seatsPerExam != null) {
      if (merged.seatsPerExam > merged.capacity) {
        throw new BadRequestException(
          `seatsPerExam cannot exceed the room capacity (${merged.capacity})`,
        );
      }
      if (
        classroomCapacity != null &&
        merged.seatsPerExam > classroomCapacity
      ) {
        throw new BadRequestException(
          `seatsPerExam cannot exceed the classroom capacity (${classroomCapacity})`,
        );
      }
    }
    const seatsUsed = merged.seatsPerExam ?? merged.capacity;
    if (
      merged.rows != null &&
      merged.columns != null &&
      merged.rows * merged.columns < seatsUsed
    ) {
      throw new BadRequestException(
        `Seating grid ${merged.rows}x${merged.columns} is too small for ${seatsUsed} seats`,
      );
    }
  }

  async create(tenantId: string, dto: CreateHallDto) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.hall.findFirst({
        where: { tenantId, name: dto.name.trim() },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('A hall with this name already exists');
      }
      await this.validateRoomSettings(tx, tenantId, {
        capacity: dto.capacity,
        classroomId: dto.classroomId ?? null,
        seatsPerExam: dto.seatsPerExam ?? null,
        rows: dto.rows ?? null,
        columns: dto.columns ?? null,
      });
      try {
        return await tx.hall.create({
          data: {
            tenantId,
            name: dto.name.trim(),
            capacity: dto.capacity,
            type: dto.type as any,
            classroomId: dto.classroomId ?? null,
            seatsPerExam: dto.seatsPerExam ?? null,
            rows: dto.rows ?? null,
            columns: dto.columns ?? null,
          },
        });
      } catch (error) {
        if (this.isUniqueConstraintError(error)) {
          throw new ConflictException('A hall with this name already exists');
        }
        throw error;
      }
    });
  }

  async update(tenantId: string, id: string, dto: UpdateHallDto) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.hall.findFirst({ where: { id, tenantId } });
      if (!existing) throw new NotFoundException('Hall not found');

      if (dto.name !== undefined) {
        const dup = await tx.hall.findFirst({
          where: { tenantId, name: dto.name.trim(), id: { not: id } },
          select: { id: true },
        });
        if (dup) {
          throw new ConflictException('A hall with this name already exists');
        }
      }

      await this.validateRoomSettings(tx, tenantId, {
        capacity: dto.capacity ?? existing.capacity,
        classroomId:
          dto.classroomId !== undefined
            ? dto.classroomId
            : existing.classroomId,
        seatsPerExam:
          dto.seatsPerExam !== undefined
            ? dto.seatsPerExam
            : existing.seatsPerExam,
        rows: dto.rows !== undefined ? dto.rows : existing.rows,
        columns: dto.columns !== undefined ? dto.columns : existing.columns,
      });
      try {
        return await tx.hall.update({
          where: { id_tenantId: { id, tenantId } },
          data: {
            name: dto.name?.trim(),
            capacity: dto.capacity,
            type: dto.type as any,
            ...(dto.classroomId !== undefined
              ? { classroomId: dto.classroomId }
              : {}),
            ...(dto.seatsPerExam !== undefined
              ? { seatsPerExam: dto.seatsPerExam }
              : {}),
            ...(dto.rows !== undefined ? { rows: dto.rows } : {}),
            ...(dto.columns !== undefined ? { columns: dto.columns } : {}),
          },
        });
      } catch (error) {
        if (this.isUniqueConstraintError(error)) {
          throw new ConflictException('A hall with this name already exists');
        }
        throw error;
      }
    });
  }

  async remove(tenantId: string, id: string) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.hall.findFirst({
        where: { id, tenantId },
        select: {
          id: true,
          _count: {
            select: {
              timetableSlots: true,
              seatAssignments: true,
              invigilationDuties: true,
            },
          },
        },
      });
      if (!existing) throw new NotFoundException('Hall not found');
      const upcoming = await tx.examRoomAssignment.findFirst({
        where: {
          tenantId,
          hallId: id,
          exam: {
            OR: [
              {
                status: {
                  in: [
                    'DRAFT',
                    'SCHEDULED',
                    'ONGOING',
                    'MARKS_OPEN',
                    'MODERATION',
                  ],
                },
              },
              {
                endsOn: {
                  gte: new Date(new Date().toISOString().slice(0, 10)),
                },
              },
            ],
          },
        },
        select: { id: true },
      });
      if (upcoming) {
        throw new ConflictException(
          'Cannot delete a room that is used by an upcoming exam',
        );
      }
      const used =
        existing._count.timetableSlots +
        existing._count.seatAssignments +
        existing._count.invigilationDuties;
      if (used > 0) {
        throw new ConflictException(
          'Cannot delete a room referenced by scheduled exam sessions',
        );
      }
      await tx.hall.delete({ where: { id_tenantId: { id, tenantId } } });
      return { id };
    });
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }
}
