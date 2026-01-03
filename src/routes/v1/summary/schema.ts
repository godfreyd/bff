export const summarySchema = {
	params: {
		type: 'object',
		required: ['userId'],
		properties: {
			userId: { type: 'string', pattern: '^\\d+$' },
		},
	},
}