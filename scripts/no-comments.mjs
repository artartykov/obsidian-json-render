const ALLOWED = /^\s*(eslint-disable|eslint-enable|@ts-expect-error)/;

export default {
  rules: {
    'no-comments': {
      meta: {
        type: 'suggestion',
        schema: [],
        messages: { noComments: 'Comments are not allowed.' },
      },
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              if (ALLOWED.test(comment.value)) continue;
              context.report({ loc: comment.loc, messageId: 'noComments' });
            }
          },
        };
      },
    },
  },
};
