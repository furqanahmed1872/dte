import { type User } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { RoleType, PermissionLevel } from '../../../modules/bae/models/enums';

export class UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  }

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  }

  async create(data: { email: string; name: string; password: string }): Promise<User> {
    return prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        userName: data.name,
        password: data.password,
        activeFlag: false,
        isEmailVerified: false,
        roleType: RoleType.SUPPORT_USER,
        permissionLevel: PermissionLevel.READ_ONLY,
      },
    });
  }
}

export const userRepository = new UserRepository();
