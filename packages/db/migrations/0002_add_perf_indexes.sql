CREATE INDEX "needs_standup_idx" ON "cross_discipline_needs" USING btree ("standup_id");--> statement-breakpoint
CREATE INDEX "digests_workspace_generated_idx" ON "digests" USING btree ("workspace_id","generated_at");--> statement-breakpoint
CREATE INDEX "synthesis_workspace_idx" ON "research_syntheses" USING btree ("workspace_id");