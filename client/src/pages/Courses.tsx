import { useCourses } from "@/hooks/use-courses";
import { PlayCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Courses() {
  const { data: courses, isLoading } = useCourses();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">Sacred Echoes</h1>
        <p className="text-muted-foreground font-serif text-lg">Deep dive courses to strengthen your spiritual foundation.</p>
      </header>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {courses?.map((course) => (
          <div key={course.id} className="group relative bg-white rounded-2xl overflow-hidden border border-border shadow-sm hover:shadow-xl hover:border-primary/30 transition-all duration-300">
            {/* Image Area */}
            <div className="h-48 bg-stone-100 relative overflow-hidden">
              <img 
                src={course.imageUrl || "https://images.unsplash.com/photo-1491841550275-ad7854e35ca6?auto=format&fit=crop&q=80"} 
                alt={course.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
            </div>

            {/* Content Area */}
            <div className="p-6">
              <h3 className="text-xl font-bold font-serif mb-2 group-hover:text-primary transition-colors">{course.title}</h3>
              <p className="text-sm text-muted-foreground line-clamp-3 mb-6">
                {course.description}
              </p>
              
              <div className="flex items-center justify-between mt-auto">
                <Button variant="outline" className="w-full border-primary/20 text-primary hover:bg-primary/5 group/btn">
                  <PlayCircle className="w-4 h-4 mr-2 group-hover/btn:scale-110 transition-transform" />
                  Start Course
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
