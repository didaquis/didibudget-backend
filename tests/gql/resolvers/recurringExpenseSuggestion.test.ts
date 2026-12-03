import { describe, expect, test, beforeEach, vi } from 'vitest';
import { Mutation, Query } from '#/gql/resolvers/recurringExpenseSuggestion.js';
import { createMockContext } from '../../mocks/createMockContext.js';
import * as models from '#/data/models/index.js';
import { UserInputError } from '#/gql/errors.js';

const mockPopulatedSuggestion = {
	isActive: true,
	startDay: 1,
	endDay: 5,
	uuid: 'suggestion-uuid-1',
	suggestedExpense: {
		category: { _id: 'category-id-1', name: 'Housing', emojis: ['🏠'] },
		subcategory: { _id: 'subcategory-id-1', name: 'Electricity bill', emojis: ['💡'] },
		quantity: 50
	}
};

vi.mock('#/data/models/index.js', () => ({
	RecurringExpenseSuggestion: {
		create: vi.fn(),
		find: vi.fn(),
		findOneAndUpdate: vi.fn(),
		deleteOne: vi.fn()
	},
	ExpenseCategory: {},
	ExpenseSubcategory: {}
}));

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

const mockSort = vi.fn().mockReturnThis();

const mockFindResult = (suggestions: unknown[]) => {
	asMock(models.RecurringExpenseSuggestion.find).mockReturnValueOnce({
		sort: mockSort,
		populate: vi.fn().mockReturnThis(),
		lean: vi.fn().mockResolvedValueOnce(suggestions)
	});
};

const mockSuccessfulSave = () => {
	asMock(models.RecurringExpenseSuggestion.create).mockResolvedValueOnce({ _id: 'suggestion-id-1' });
	mockFindResult([mockPopulatedSuggestion]);
};

const validArgs = {
	isActive: true,
	startDay: 1,
	endDay: 5,
	suggestedExpense: {
		category: 'category-id-1',
		subcategory: 'subcategory-id-1',
		quantity: 50
	}
};

describe('recurringExpenseSuggestion resolvers', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Query.getRecurringExpenseSuggestions', () => {
		test('Should sort the suggestions by their days so a row keeps its place after an update', async () => {
			const context = createMockContext();
			mockFindResult([mockPopulatedSuggestion]);

			await Query.getRecurringExpenseSuggestions({}, {}, context);

			expect(mockSort).toHaveBeenCalledWith({ startDay: 1, endDay: 1, _id: 1 });
		});
	});

	describe('Mutation.registerRecurringExpenseSuggestion', () => {
		test('Should validate the category identifier', async () => {
			const context = createMockContext();
			mockSuccessfulSave();

			await Mutation.registerRecurringExpenseSuggestion({}, validArgs, context);

			expect(context.di.parameterValidations.isValidObjectId).toHaveBeenCalledWith('category-id-1');
		});

		test('Should validate the subcategory identifier when it is provided', async () => {
			const context = createMockContext();
			mockSuccessfulSave();

			await Mutation.registerRecurringExpenseSuggestion({}, validArgs, context);

			expect(context.di.parameterValidations.isValidObjectId).toHaveBeenCalledWith('subcategory-id-1');
		});

		test('Should not validate the subcategory identifier when it is omitted', async () => {
			const context = createMockContext();
			mockSuccessfulSave();

			await Mutation.registerRecurringExpenseSuggestion({}, {
				...validArgs,
				suggestedExpense: { category: 'category-id-1', quantity: 50 }
			}, context);

			expect(context.di.parameterValidations.isValidObjectId).toHaveBeenCalledTimes(1);
		});

		test('Should not validate the subcategory identifier when it is null', async () => {
			const context = createMockContext();
			mockSuccessfulSave();

			await Mutation.registerRecurringExpenseSuggestion({}, {
				...validArgs,
				suggestedExpense: { category: 'category-id-1', subcategory: null, quantity: 50 }
			}, context);

			expect(context.di.parameterValidations.isValidObjectId).toHaveBeenCalledTimes(1);
			expect(context.di.parameterValidations.isValidObjectId).not.toHaveBeenCalledWith(null);
		});

		test('Should not create the suggestion when the identifier is invalid', async () => {
			const context = createMockContext();
			(context.di.parameterValidations.isValidObjectId as ReturnType<typeof vi.fn>).mockImplementation(() => {
				throw new UserInputError('The identifier provided is not valid');
			});

			await expect(Mutation.registerRecurringExpenseSuggestion({}, {
				...validArgs,
				suggestedExpense: { category: 'nope', quantity: 50 }
			}, context)).rejects.toThrow(UserInputError);

			expect(models.RecurringExpenseSuggestion.create).not.toHaveBeenCalled();
		});

		test('Should validate that both days are within the month', async () => {
			const context = createMockContext();
			mockSuccessfulSave();

			await Mutation.registerRecurringExpenseSuggestion({}, validArgs, context);

			expect(context.di.parameterValidations.isIntegerBetween).toHaveBeenCalledWith(1, 1, 31);
			expect(context.di.parameterValidations.isIntegerBetween).toHaveBeenCalledWith(5, 1, 31);
		});
	});

	describe('Mutation.updateRecurringExpenseSuggestion', () => {
		const updateArgs = { uuid: 'suggestion-uuid-1', ...validArgs, isActive: false, startDay: 28, endDay: 3 };

		test('Should replace the fields of the suggestion owned by the user', async () => {
			const context = createMockContext();
			asMock(models.RecurringExpenseSuggestion.findOneAndUpdate).mockResolvedValueOnce({ _id: 'suggestion-id-1' });
			mockFindResult([mockPopulatedSuggestion]);

			await Mutation.updateRecurringExpenseSuggestion({}, updateArgs, context);

			expect(models.RecurringExpenseSuggestion.findOneAndUpdate).toHaveBeenCalledWith(
				{ uuid: 'suggestion-uuid-1', user_id: 'user-id-1' },
				{
					$set: {
						isActive: false,
						startDay: 28,
						endDay: 3,
						suggestedExpense: { category: 'category-id-1', subcategory: 'subcategory-id-1', quantity: 50 }
					}
				},
				{ new: true, runValidators: true }
			);
		});

		test('Should drop the previous subcategory when none is sent', async () => {
			const context = createMockContext();
			asMock(models.RecurringExpenseSuggestion.findOneAndUpdate).mockResolvedValueOnce({ _id: 'suggestion-id-1' });
			mockFindResult([mockPopulatedSuggestion]);

			await Mutation.updateRecurringExpenseSuggestion({}, {
				...updateArgs,
				suggestedExpense: { category: 'category-id-1', subcategory: null, quantity: 50 }
			}, context);

			const [, update] = asMock(models.RecurringExpenseSuggestion.findOneAndUpdate).mock.calls[0];
			expect(update.$set.suggestedExpense.subcategory).toBeUndefined();
		});

		test('Should return the updated suggestion', async () => {
			const context = createMockContext();
			asMock(models.RecurringExpenseSuggestion.findOneAndUpdate).mockResolvedValueOnce({ _id: 'suggestion-id-1' });
			mockFindResult([mockPopulatedSuggestion]);

			const result = await Mutation.updateRecurringExpenseSuggestion({}, updateArgs, context);

			expect(result?.uuid).toBe('suggestion-uuid-1');
		});

		test('Should return null when the suggestion does not exist', async () => {
			const context = createMockContext();
			asMock(models.RecurringExpenseSuggestion.findOneAndUpdate).mockResolvedValueOnce(null);

			const result = await Mutation.updateRecurringExpenseSuggestion({}, updateArgs, context);

			expect(result).toBeNull();
		});

		test('Should not update the suggestion when a day is out of range', async () => {
			const context = createMockContext();
			asMock(context.di.parameterValidations.isIntegerBetween).mockImplementation(() => {
				throw new UserInputError('The value provided should be an integer between 1 and 31');
			});

			await expect(Mutation.updateRecurringExpenseSuggestion({}, { ...updateArgs, startDay: 32 }, context)).rejects.toThrow(UserInputError);

			expect(models.RecurringExpenseSuggestion.findOneAndUpdate).not.toHaveBeenCalled();
		});
	});

	describe('Mutation.deleteRecurringExpenseSuggestion', () => {
		test('Should delete the suggestion owned by the user and return it', async () => {
			const context = createMockContext();
			mockFindResult([mockPopulatedSuggestion]);

			const result = await Mutation.deleteRecurringExpenseSuggestion({}, { uuid: 'suggestion-uuid-1' }, context);

			expect(models.RecurringExpenseSuggestion.deleteOne).toHaveBeenCalledWith({ uuid: 'suggestion-uuid-1', user_id: 'user-id-1' });
			expect(result?.uuid).toBe('suggestion-uuid-1');
		});

		test('Should return null and delete nothing when the suggestion does not exist', async () => {
			const context = createMockContext();
			mockFindResult([]);

			const result = await Mutation.deleteRecurringExpenseSuggestion({}, { uuid: 'missing' }, context);

			expect(result).toBeNull();
			expect(models.RecurringExpenseSuggestion.deleteOne).not.toHaveBeenCalled();
		});
	});
});
