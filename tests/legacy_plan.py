"""v1.3: the app no longer creates a generic multi-step plan. Tests written for multi-step plans seed one with the old template
(buildWorkPlan, still in planner.js for this purpose) right after Planejar, then reopen the planning screen of that project."""
JS = """async name=>{const st=await import('./js/storage.js'),pl=await import('./js/planner.js');const d=await st.load();
const p=d.projects.find(x=>x.name===name);const text=[p.description,p.objective,p.deliverable,p.originalRequest,p.constraints].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join('\\n')||p.name;
p.plan=pl.buildWorkPlan(text).plan;await st.save(d);return p.plan.steps.length}"""
def legacy_plan(page, name):
    page.locator('.mini').first.wait_for()
    n = page.evaluate(JS, name); page.reload(); page.wait_for_selector('#nav button')
    page.locator('#nav [data-page="projects"]').click()
    page.locator('article').filter(has_text=name).locator('[data-action="plan-project"]').first.click()
    page.locator('.mini').nth(n - 1).wait_for()
    return n
