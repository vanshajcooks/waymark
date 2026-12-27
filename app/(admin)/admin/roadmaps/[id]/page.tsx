import dbConnect from "../../../../../lib/db";
import Roadmap from "../../../../../models/Roadmap";
import { notFound, redirect } from "next/navigation";
import { isValidObjectId } from "../../../../../lib/validation";
import { getAuthenticatedDbUser } from "../../../../../lib/auth-guards";
import { updateRoadmap } from "../../../../../actions/admin-roadmaps";
import { addStep, deleteStep, addResource, deleteResource } from "../../../../../actions/admin-roadmaps";
import { moveStep } from "../../../../../actions/admin-roadmaps";
import { moveResource } from "../../../../../actions/admin-roadmaps";
import { updateStep } from "../../../../../actions/admin-roadmaps";
import { updateResource } from "../../../../../actions/admin-roadmaps";


interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditRoadmapPage({ params }: PageProps) {
  const admin = await getAuthenticatedDbUser();
  if (!admin || admin.role !== "admin") {
    redirect("/roadmaps");
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    notFound();
  }

  await dbConnect();

  const roadmapDoc = await Roadmap.findById(id);

  if (!roadmapDoc) {
    notFound();
  }

  const roadmap = JSON.parse(JSON.stringify(roadmapDoc));

  if (!roadmap) {
    notFound();
  }

 return (
   <div className="space-y-14">
     {/* Header */}
     <div className="mb-6">
       <a
         href="/admin"
         className="font-mono-tech text-xs font-bold text-[var(--wm-primary-soft-ink)] hover:underline"
       >
         ← Back to Admin
       </a>
     </div>

     <header className="space-y-2">
       <h1 className="text-2xl font-semibold tracking-tight">Edit Roadmap</h1>
       <p className="text-sm text-[var(--wm-ink-muted)]">
         Manage roadmap details, steps, and resources.
       </p>
     </header>

     {/* Roadmap Info */}
     <section className="wm-window-white p-6 space-y-4">
       <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--wm-ink)]">
         Roadmap information
       </h2>

       <form action={updateRoadmap} className="grid gap-3 max-w-md">
         <input type="hidden" name="roadmapId" value={roadmap._id.toString()} />

         <input
           type="text"
           name="title"
           defaultValue={roadmap.title}
           className="wm-input px-3 py-2 text-sm"
           required
         />

         <input
           type="text"
           name="domain"
           defaultValue={roadmap.domain}
           className="wm-input px-3 py-2 text-sm"
           required
         />

         <input
           type="text"
           name="slug"
           defaultValue={roadmap.slug}
           className="wm-input px-3 py-2 text-sm"
           required
         />

         <button
           type="submit"
           className="wm-btn-primary font-mono-tech mt-2 w-fit px-4 py-2 text-xs font-bold uppercase"
         >
           Save changes
         </button>
       </form>
     </section>

     {/* Steps */}
     <section className="space-y-6">
       <div className="flex items-center justify-between">
         <h2 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--wm-ink)]">Steps</h2>
       </div>

       {/* Add Step */}
       <form
         action={addStep}
         className="wm-window-white p-6 grid gap-3 max-w-md"
       >
         <input type="hidden" name="roadmapId" value={roadmap._id.toString()} />

         <input
           type="text"
           name="title"
           placeholder="Step title"
           className="wm-input px-3 py-2 text-sm"
           required
         />

         <textarea
           name="description"
           placeholder="Short description (optional)"
           rows={3}
           className="wm-input px-3 py-2 text-sm"
         />

         <button
           type="submit"
           className="wm-btn-primary font-mono-tech mt-1 w-fit px-4 py-2 text-xs font-bold uppercase"
         >
           Add step
         </button>
       </form>

       {/* Existing Steps */}
       <div className="space-y-4">
         {roadmap.steps.map(
           (step: {
             _id: { toString(): string };
             title: string;
             description?: string;
             resources: Array<{
               _id: { toString(): string };
               title: string;
               url: string;
               type: string;
             }>;
           }) => (
           <div
             key={step._id.toString()}
             className="wm-window-white p-6 space-y-4"
           >
             {/* Step Header */}
             <div className="flex items-start justify-between gap-6">
               <form action={updateStep} className="space-y-2 flex-1">
                 <input
                   type="hidden"
                   name="roadmapId"
                   value={roadmap._id.toString()}
                 />
                 <input
                   type="hidden"
                   name="stepId"
                   value={step._id.toString()}
                 />

                 <input
                   type="text"
                   name="title"
                   defaultValue={step.title}
                   className="wm-input w-full px-3 py-2 text-sm"
                   required
                 />

                 <textarea
                   name="description"
                   defaultValue={step.description}
                   rows={2}
                   className="wm-input w-full px-3 py-2 text-sm"
                 />

                 <button
                   type="submit"
                   className="wm-btn-chrome font-mono-tech px-2.5 py-1 text-xs font-bold uppercase"
                 >
                   Save step
                 </button>
               </form>

               {/* Step Actions */}
               <div className="flex flex-col items-end gap-2 text-xs">
                 <form
                   action={async () => {
                     "use server";
                     await moveStep(
                       roadmap._id.toString(),
                       step._id.toString(),
                       "up"
                     );
                   }}
                 >
                   <button className="wm-btn-chrome px-2 py-0.5 text-xs">
                     ↑
                   </button>
                 </form>

                 <form
                   action={async () => {
                     "use server";
                     await moveStep(
                       roadmap._id.toString(),
                       step._id.toString(),
                       "down"
                     );
                   }}
                 >
                   <button className="wm-btn-chrome px-2 py-0.5 text-xs">
                     ↓
                   </button>
                 </form>

                 <form action={deleteStep}>
                   <input
                     type="hidden"
                     name="roadmapId"
                     value={roadmap._id.toString()}
                   />
                   <input
                     type="hidden"
                     name="stepId"
                     value={step._id.toString()}
                   />
                   <button className="font-mono-tech text-xs text-[var(--wm-danger-ink)] hover:underline transition">
                     Delete
                   </button>
                 </form>
               </div>
             </div>

             {/* Resources */}
             <div className="space-y-3">
               {step.resources.map((res) => (
                 <div
                   key={res._id?.toString()}
                   className="flex items-center justify-between gap-4 text-sm"
                 >
                   <form
                     action={updateResource}
                     className="flex gap-2 flex-wrap"
                   >
                     <input
                       type="hidden"
                       name="roadmapId"
                       value={roadmap._id.toString()}
                     />
                     <input
                       type="hidden"
                       name="stepId"
                       value={step._id.toString()}
                     />
                     <input
                       type="hidden"
                       name="resourceId"
                       value={res._id?.toString()}
                     />

                     <input
                       name="title"
                       defaultValue={res.title}
                       className="wm-input px-2 py-1 text-xs"
                     />

                     <input
                       name="url"
                       defaultValue={res.url}
                       className="wm-input px-2 py-1 text-xs"
                     />

                     <select
                       name="type"
                       defaultValue={res.type}
                       className="wm-input px-2 py-1 text-xs"
                     >
                       <option value="article">Article</option>
                       <option value="video">Video</option>
                       <option value="tool">Tool</option>
                     </select>

                     <button className="wm-btn-chrome font-mono-tech px-2.5 py-1 text-xs font-bold uppercase">
                       Save
                     </button>
                   </form>

                   <div className="flex gap-2 text-xs">
                     <form
                       action={async () => {
                         "use server";
                         await moveResource(
                           roadmap._id.toString(),
                           step._id.toString(),
                           res._id.toString(),
                           "up"
                         );
                       }}
                     >
                       <button className="wm-btn-chrome px-2 py-0.5 text-xs">
                         ↑
                       </button>
                     </form>

                     <form
                       action={async () => {
                         "use server";
                         await moveResource(
                           roadmap._id.toString(),
                           step._id.toString(),
                           res._id.toString(),
                           "down"
                         );
                       }}
                     >
                       <button className="wm-btn-chrome px-2 py-0.5 text-xs">
                         ↓
                       </button>
                     </form>

                     <form action={deleteResource}>
                       <input
                         type="hidden"
                         name="roadmapId"
                         value={roadmap._id.toString()}
                       />
                       <input
                         type="hidden"
                         name="stepId"
                         value={step._id.toString()}
                       />
                       <input
                         type="hidden"
                         name="resourceId"
                         value={res._id?.toString()}
                       />
                       <button className="font-mono-tech text-xs text-[var(--wm-danger-ink)] hover:underline">
                         Delete
                       </button>
                     </form>
                   </div>
                 </div>
               ))}

               {/* Add Resource */}
               <form
                 action={addResource}
                 className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-2"
               >
                 <input
                   type="hidden"
                   name="roadmapId"
                   value={roadmap._id.toString()}
                 />
                 <input
                   type="hidden"
                   name="stepId"
                   value={step._id.toString()}
                 />

                 <input
                   name="title"
                   placeholder="Title"
                   className="wm-input px-2 py-1 text-xs"
                   required
                 />
                 <input
                   name="url"
                   placeholder="URL"
                   className="wm-input px-2 py-1 text-xs"
                   required
                 />
                 <select
                   name="type"
                   className="wm-input px-2 py-1 text-xs"
                   required
                 >
                   <option value="">Type</option>
                   <option value="article">Article</option>
                   <option value="video">Video</option>
                   <option value="tool">Tool</option>
                 </select>

                 <button className="wm-btn-chrome font-mono-tech px-2.5 py-1 text-xs font-bold uppercase">
                   Add
                 </button>
               </form>
             </div>
           </div>
         ))}
       </div>
     </section>
   </div>
 );
}
