import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('NotificationsController', () => {
  let controller: NotificationsController;
  let service: NotificationsService;

  const mockService = {
    create: jest.fn(),
    findMyNotifications: jest.fn(),
    markAsRead: jest.fn(),
    markAllRead: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: mockService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(TenantGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<NotificationsController>(NotificationsController);
    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should call markAsRead when PATCH /:id/read is invoked', async () => {
    mockService.markAsRead.mockResolvedValue({ id: '1', status: 'READ' });
    const result = await controller.markAsReadPatch(
      'tenant-1',
      'user-1',
      'notif-1',
    );
    expect(service.markAsRead).toHaveBeenCalledWith(
      'tenant-1',
      'notif-1',
      'user-1',
    );
    expect(result).toEqual({ id: '1', status: 'READ' });
  });

  it('should call markAllRead when PATCH /read-all is invoked', async () => {
    mockService.markAllRead.mockResolvedValue({ marked: 3 });
    const result = await controller.markAllReadPatch('tenant-1', 'user-1');
    expect(service.markAllRead).toHaveBeenCalledWith('tenant-1', 'user-1');
    expect(result).toEqual({ marked: 3 });
  });

  it('should call markAsRead when PUT /:id/read is invoked (back-compat)', async () => {
    mockService.markAsRead.mockResolvedValue({ id: '1', status: 'READ' });
    await controller.markAsRead('tenant-1', 'user-1', 'notif-1');
    expect(service.markAsRead).toHaveBeenCalledWith(
      'tenant-1',
      'notif-1',
      'user-1',
    );
  });

  it('should call markAllRead when PUT /read-all is invoked (back-compat)', async () => {
    mockService.markAllRead.mockResolvedValue({ marked: 2 });
    await controller.markAllRead('tenant-1', 'user-1');
    expect(service.markAllRead).toHaveBeenCalledWith('tenant-1', 'user-1');
  });
});
