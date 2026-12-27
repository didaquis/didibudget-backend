import { describe, expect, test } from 'vitest';
import { Types } from 'mongoose';
import { userDTO } from '#/dto/userDTO.js';

describe('userDTO', () => {
	test('Should map the public fields and leave out the internal ones', () => {
		const publicFields = {
			email: 'test@example.com',
			isAdmin: false,
			isActive: true,
			uuid: 'user-uuid-1',
			registrationDate: new Date('2024-01-01T00:00:00.000Z'),
			lastLogin: new Date('2024-02-01T00:00:00.000Z')
		};

		const user = { ...publicFields, _id: new Types.ObjectId(), password: 'hashed-password' };

		const result = userDTO(user);

		expect(result).toStrictEqual(publicFields);
	});
});
