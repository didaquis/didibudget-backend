import type { IUser } from '#/data/models/index.js';

export type UserDTO = Pick<IUser, 'email' | 'isAdmin' | 'isActive' | 'uuid' | 'registrationDate' | 'lastLogin'>;

/**
 * Builds a DTO of user. Internal fields, such as the password hash, are left out
 */
export const userDTO = (user: UserDTO): UserDTO => {
	return {
		email: user.email,
		isAdmin: user.isAdmin,
		isActive: user.isActive,
		uuid: user.uuid,
		registrationDate: user.registrationDate,
		lastLogin: user.lastLogin
	};
};
