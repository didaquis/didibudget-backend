const recurringExpenseSuggestion: string = `
	type RecurringExpenseSuggestion {
		isActive: Boolean!
		startDay: Int!
		endDay: Int!
		uuid: String!
		suggestedExpense: SuggestedExpense!
	}

	type SuggestedExpense {
		category: ID!
		subcategory: ID
		quantity: Float!
		categoryName: String!
		categoryEmojis: [String]!,
		subcategoryName: String,
		subcategoryEmojis: [String]!,
	}

	type Query {
		""" Get list of recurring expense suggestion for a specific user """
		getRecurringExpenseSuggestions: [RecurringExpenseSuggestion]

		""" Get list of active recurring expense suggestions for a user for a specific day of the month """
		getRecurringExpenseSuggestionsByDay (day: Int!): [RecurringExpenseSuggestion]
	}

	input SuggestedExpenseInput {
		category: ID!
		subcategory: ID
		quantity: Float!
	}

	type Mutation {
		""" It allows register a recurring expense suggestion """
		registerRecurringExpenseSuggestion(isActive: Boolean!, startDay: Int!, endDay: Int!, suggestedExpense: SuggestedExpenseInput!): RecurringExpenseSuggestion

		""" It replaces every field of a recurring expense suggestion. Returns null when the suggestion does not exist """
		updateRecurringExpenseSuggestion(uuid: String!, isActive: Boolean!, startDay: Int!, endDay: Int!, suggestedExpense: SuggestedExpenseInput!): RecurringExpenseSuggestion

		""" It deletes a recurring expense suggestion. Returns null when the suggestion does not exist """
		deleteRecurringExpenseSuggestion(uuid: String!): RecurringExpenseSuggestion
	}
`;

export default recurringExpenseSuggestion;
