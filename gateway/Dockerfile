# Evolution API 2.3.8 plus the unreleased fix from PR #2728
# (https://github.com/evolution-foundation/evolution-api/pull/2728). When a customer's phone can't decrypt a
# message, it asks for it again. If the gateway can't find that message, 2.3.8 answers with an empty message,
# which the customer sees as a blank bubble. With the fix it sends nothing. The PR's one behaviour change is
# getMessage's catch returning undefined instead of { conversation: '' }; a missing row already lands in that
# catch. The build fails if the code it patches has changed. Drop this file once a release includes the fix.
FROM evoapicloud/evolution-api:v2.3.8
RUN old='catch{return{conversation:""}}}async defineAuthState' new='catch{return}}async defineAuthState' \
 && grep -rlF "$old" dist | xargs sed -i "s/$old/$new/" \
 && ! grep -rqF "$old" dist \
 && grep -rqF "$new" dist
