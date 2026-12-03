import type { FilterQuery } from 'mongoose';
import { recurringExpenseSuggestionDTO, RecurringExpenseSuggestionDTO, type SuggestedExpensePopulated } from '#/dto/recurringExpenseSuggestionDTO.js';
import type { IRecurringExpenseSuggestion } from '#/data/models/schemas/RecurringExpenseSuggestionSchema.js';
import { isProvided } from '#/helpers/isProvided.js';
import { Context } from '../auth/setContext.js';
interface GetRecurringExpenseSuggestionsByDayArgs {
	day: number;
}

interface RecurringExpenseSuggestionFields {
	isActive: boolean;
	startDay: number;
	endDay: number;
	suggestedExpense: {
		category: string;
		subcategory?: string | null;
		quantity: number;
	};
}

interface UpdateRecurringExpenseSuggestionArgs extends RecurringExpenseSuggestionFields {
	uuid: string;
}

interface DeleteRecurringExpenseSuggestionArgs {
	uuid: string;
}

const FIRST_DAY_OF_MONTH = 1;
const LAST_DAY_OF_MONTH = 31;

/**
 * Without a sort, MongoDB may return an updated document in a different place
 */
const SUGGESTIONS_ORDER = { startDay: 1, endDay: 1, _id: 1 } as const;

/**
 * Find recurring expense suggestions with their category and subcategory populated, as DTOs
 */
const findSuggestions = async (context: Context, filter: FilterQuery<IRecurringExpenseSuggestion>): Promise<RecurringExpenseSuggestionDTO[]> => {
	const suggestions = await context.di.model.RecurringExpenseSuggestion.find(filter)
		.sort(SUGGESTIONS_ORDER)
		.populate<{ suggestedExpense: SuggestedExpensePopulated }>({ path: 'suggestedExpense.category', select: 'name emojis', model: context.di.model.ExpenseCategory })
		.populate<{ suggestedExpense: SuggestedExpensePopulated }>({ path: 'suggestedExpense.subcategory', select: 'name emojis', model: context.di.model.ExpenseSubcategory })
		.lean();

	return suggestions.map((suggestion) => recurringExpenseSuggestionDTO(suggestion));
};

/**
 * Validate the editable fields of a recurring expense suggestion
 */
const validateSuggestionFields = (context: Context, { startDay, endDay, suggestedExpense }: RecurringExpenseSuggestionFields): void => {
	context.di.parameterValidations.isIntegerBetween(startDay, FIRST_DAY_OF_MONTH, LAST_DAY_OF_MONTH);
	context.di.parameterValidations.isIntegerBetween(endDay, FIRST_DAY_OF_MONTH, LAST_DAY_OF_MONTH);
	context.di.parameterValidations.isValidObjectId(suggestedExpense.category);
	if (isProvided(suggestedExpense.subcategory)) {
		context.di.parameterValidations.isValidObjectId(suggestedExpense.subcategory);
	}
};

/**
 * Build the document fields of a recurring expense suggestion from the mutation arguments
 */
const buildSuggestionFields = ({ isActive, startDay, endDay, suggestedExpense }: RecurringExpenseSuggestionFields) => {
	return {
		isActive,
		startDay,
		endDay,
		suggestedExpense: {
			category: suggestedExpense.category,
			subcategory: isProvided(suggestedExpense.subcategory) ? suggestedExpense.subcategory : undefined,
			quantity: suggestedExpense.quantity
		}
	};
};

/**
 * All resolvers related to Recurring Expense Suggestion
 */
export const Query = {
	/**
	 * Get all recurring expense suggestions for an user
	 */
	getRecurringExpenseSuggestions: async (_parent: unknown, _args: unknown, context: Context): Promise<RecurringExpenseSuggestionDTO[]> => {
		context.di.authValidation.ensureThatUserIsLogged(context);

		const user = await context.di.authValidation.getUser(context);

		return findSuggestions(context, { user_id: user._id });
	},
	/**
	 * Get the active recurring expense suggestions for an user for a specific day of the month
	 */
	getRecurringExpenseSuggestionsByDay: async (_parent: unknown, { day }: GetRecurringExpenseSuggestionsByDayArgs, context: Context): Promise<RecurringExpenseSuggestionDTO[]> => {
		context.di.authValidation.ensureThatUserIsLogged(context);
		context.di.parameterValidations.isIntegerBetween(day, FIRST_DAY_OF_MONTH, LAST_DAY_OF_MONTH);

		const user = await context.di.authValidation.getUser(context);

		return findSuggestions(context, {
			user_id: user._id,
			isActive: true,
			$expr: {
				$or: [
					{
						$and: [
							{ $lte: ['$startDay', day] },
							{ $gte: ['$endDay', day] }
						]
					},
					{
						$and: [
							{ $gt: ['$startDay', '$endDay'] },
							{
								$or: [
									{ $gte: [day, '$startDay'] },
									{ $lte: [day, '$endDay'] }
								]
							}
						]
					}
				]
			}
		});
	},
};

export const Mutation = {
	/**
	 * Register a recurring expense suggestion
	 */
	registerRecurringExpenseSuggestion: async (_parent: unknown, args: RecurringExpenseSuggestionFields, context: Context): Promise<RecurringExpenseSuggestionDTO> => {
		context.di.authValidation.ensureThatUserIsLogged(context);
		validateSuggestionFields(context, args);

		const user = await context.di.authValidation.getUser(context);

		const saved = await context.di.model.RecurringExpenseSuggestion.create({
			user_id: user._id,
			...buildSuggestionFields(args)
		});

		const [populated] = await findSuggestions(context, { _id: saved._id });

		if (!populated) {
			throw new Error('Failed to populate recurring expense suggestion');
		}

		return populated;
	},
	/**
	 * Replace every field of a recurring expense suggestion
	 */
	updateRecurringExpenseSuggestion: async (_parent: unknown, { uuid, ...args }: UpdateRecurringExpenseSuggestionArgs, context: Context): Promise<RecurringExpenseSuggestionDTO | null> => {
		context.di.authValidation.ensureThatUserIsLogged(context);
		validateSuggestionFields(context, args);

		const user = await context.di.authValidation.getUser(context);

		const updated = await context.di.model.RecurringExpenseSuggestion.findOneAndUpdate(
			{ uuid, user_id: user._id },
			{ $set: buildSuggestionFields(args) },
			{ new: true, runValidators: true }
		);

		if (!updated) {
			return null;
		}

		const [populated] = await findSuggestions(context, { _id: updated._id });

		return populated ?? null;
	},
	/**
	 * Delete a recurring expense suggestion
	 */
	deleteRecurringExpenseSuggestion: async (_parent: unknown, { uuid }: DeleteRecurringExpenseSuggestionArgs, context: Context): Promise<RecurringExpenseSuggestionDTO | null> => {
		context.di.authValidation.ensureThatUserIsLogged(context);

		const user = await context.di.authValidation.getUser(context);

		const [suggestion] = await findSuggestions(context, { uuid, user_id: user._id });

		if (!suggestion) {
			return null;
		}

		await context.di.model.RecurringExpenseSuggestion.deleteOne({ uuid, user_id: user._id });

		return suggestion;
	},
};
