/*
 * @naswerks/ui-kit/table/graphql — `load` functions for a table source whose rows are a GraphQL field: one for a field paged by
 * offset, one for a connection paged by cursor. Each writes the variables of a request and reads its answer; the page runs its own
 * query with its own client. Nothing here imports a GraphQL library, an HTTP client or Angular.
 */
export { cursorRows, type NasCursorPage, type NasCursorRowsOptions, type NasCursorVariables } from './cursor-rows';
export { offsetRows, type NasOffsetPage, type NasOffsetRowsOptions, type NasOffsetVariables } from './offset-rows';
