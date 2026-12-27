import { describe, expect, test, beforeEach, vi } from 'vitest';
import { Query } from '#/gql/resolvers/users.js';
import { createMockContext } from '../../mocks/createMockContext.js';
import * as models from '#/data/models/index.js';
import { ForbiddenError } from '#/gql/errors.js';

vi.mock('#/data/models/index.js', () => ({
	Users: {
		find: vi.fn()
	}
}));

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

const mockSort = vi.fn().mockReturnThis();

const mockUsers = [{ uuid: 'user-uuid-1' }, { uuid: 'user-uuid-2' }];

describe('users resolvers', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		asMock(models.Users.find).mockReturnValue({
			sort: mockSort,
			lean: vi.fn().mockResolvedValue(mockUsers)
		});
	});

	describe('Query.listAllUsers', () => {
		test('Should return the users', async () => {
			const users = await Query.listAllUsers({}, {}, createMockContext());

			expect(users).toEqual(mockUsers);
		});

		test('Should sort by administrators, then active users, then most recent login', async () => {
			await Query.listAllUsers({}, {}, createMockContext());

			// The order of the keys sets their priority, and object equality ignores it
			expect(Object.entries(mockSort.mock.calls[0][0])).toEqual([
				['isAdmin', -1],
				['isActive', -1],
				['lastLogin', -1],
				['_id', 1]
			]);
		});

		test.each([
			'ensureThatUserIsLogged',
			'ensureThatUserIsAdministrator'
		] as const)('Should not read the users when %s fails', async (validation) => {
			const context = createMockContext();
			asMock(context.di.authValidation[validation]).mockImplementation(() => {
				throw new ForbiddenError('Not allowed');
			});

			await expect(Query.listAllUsers({}, {}, context)).rejects.toThrow(ForbiddenError);

			expect(models.Users.find).not.toHaveBeenCalled();
		});
	});
});
