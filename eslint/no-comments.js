export default {
    meta: { type: 'problem', schema: [] },
    create(context) {
        return {
            Program() {
                for (const comment of context.sourceCode.getAllComments()) {
                    if (!/^\s*eslint-(disable|enable)/.test(comment.value)) {
                        context.report({ loc: comment.loc, message: 'No comments: let names and types speak.' });
                    }
                }
            },
        };
    },
};
