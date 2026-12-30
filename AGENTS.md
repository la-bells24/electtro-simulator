# Rules for agents working on Spark Lab

- **Publish without asking** (operator, 30 Dec 2026: "pr->merge without asking", then "always create pr->merge"). When a change is finished and the checks pass, open a pull request, merge it into `main`, then check the live site. Never push straight to `main`.
- Keep the artwork and the hands-on direction. The operator likes both. New features should be something a child can grab, turn or pull on the picture itself, not another panel.
- Every hands-on control also needs a button or keyboard way to do the same job, and must respect reduced motion.
- There is no build step. Every JS import and the links in `index.html` share one version tag, such as `?v=turn-20261230`. Change it everywhere when you publish, or browsers mix old and new files. Tests import without it.
- Run `npm test` and the browser suites listed in `README.md` before publishing. Stop the local server afterwards.
- When behaviour changes, update `README.md` in the same pull request.
