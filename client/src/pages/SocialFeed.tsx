import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { ObjectUploader } from "@/components/ObjectUploader";
import { Send, Image, Video, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { SocialPostCard } from "@/components/SocialPostCard";
import type { Post, User } from "@shared/schema";
import { useLanguage, translations } from "@/lib/i18n";

export default function SocialFeed() {
  const { language } = useLanguage();
  const t = translations[language];
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [newPostContent, setNewPostContent] = useState("");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video" | null>(null);

  const { data: posts = [], isLoading: postsLoading } = useQuery<Post[]>({
    queryKey: ["/api/posts"],
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const createPostMutation = useMutation({
    mutationFn: async (data: { content: string; mediaUrl?: string; mediaType?: string }) => {
      return await apiRequest("POST", "/api/posts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
      setNewPostContent("");
      setMediaUrl(null);
      setMediaType(null);
      toast({ title: t.socialFeed?.posted || "Posted!", description: t.socialFeed?.postedDesc || "Your update has been shared." });
    },
    onError: () => {
      toast({ title: t.socialFeed?.error || "Error", description: t.socialFeed?.failedPost || "Failed to create post.", variant: "destructive" });
    },
  });

  const handlePost = () => {
    if (newPostContent.trim() || mediaUrl) {
      createPostMutation.mutate({
        content: newPostContent || "",
        mediaUrl: mediaUrl || undefined,
        mediaType: mediaType || undefined,
      });
    }
  };

  const handleMediaUploadComplete = async (result: any, type: "image" | "video") => {
    if (result.successful && result.successful.length > 0) {
      const uploadedUrl = result.successful[0].uploadURL;
      try {
        const response = await apiRequest("PUT", "/api/media", { mediaURL: uploadedUrl });
        const data = await response.json();
        setMediaUrl(data.objectPath);
        setMediaType(type);
        const typeLabel = type === "image" ? (t.socialFeed?.photo || "Photo") : (t.socialFeed?.video || "Video");
        toast({ title: t.socialFeed?.uploaded || "Uploaded!", description: `${typeLabel} ${t.socialFeed?.readyToPost || "ready to post."}` });
      } catch (error) {
        toast({ title: t.socialFeed?.uploadFailed || "Upload Failed", description: t.socialFeed?.uploadFailedDesc || "Could not process the uploaded file. Please try again.", variant: "destructive" });
      }
    }
  };

  const getUploadParams = async () => {
    const response = await apiRequest("POST", "/api/objects/upload");
    const data = await response.json();
    return { method: "PUT" as const, url: data.uploadURL };
  };

  const getUserById = (userId: string | null) => {
    if (!userId) return null;
    return users.find(u => u.id === userId);
  };

  const currentUserName = currentUser 
    ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email || (t.common?.you || 'You')
    : (t.common?.you || 'You');

  const clearMedia = () => {
    setMediaUrl(null);
    setMediaType(null);
  };

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div>
        <h1 className="text-3xl font-semibold">{t.socialFeed?.title || "Social Feed"}</h1>
        <p className="text-muted-foreground mt-1">{t.socialFeed?.subtitle || "Share updates, photos, and videos with your team"}</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex gap-3">
            <UserAvatar 
              name={currentUserName} 
              avatar={currentUser?.profileImageUrl} 
              size="md" 
            />
            <div className="flex-1 space-y-3">
              <Textarea
                placeholder={t.socialFeed?.whatsOnMind || "What's on your mind?"}
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                className="resize-none min-h-[80px]"
                data-testid="input-post-content"
              />
              
              {mediaUrl && (
                <div className="relative rounded-lg overflow-hidden bg-muted">
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute top-2 right-2 z-10 h-8 w-8"
                    onClick={clearMedia}
                    data-testid="button-remove-media"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                  {mediaType === "image" ? (
                    <img 
                      src={mediaUrl} 
                      alt={t.socialFeed?.uploadPreview || "Upload preview"} 
                      className="max-h-64 w-full object-contain"
                    />
                  ) : (
                    <video 
                      src={mediaUrl} 
                      controls 
                      className="max-h-64 w-full"
                    />
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  <ObjectUploader
                    maxNumberOfFiles={1}
                    maxFileSize={10485760}
                    allowedFileTypes={["image/*"]}
                    onGetUploadParameters={getUploadParams}
                    onComplete={(result) => handleMediaUploadComplete(result, "image")}
                    buttonVariant="ghost"
                    buttonSize="sm"
                  >
                    <Image className={`h-4 w-4 ${language === 'ar' ? 'ml-1' : 'mr-1'}`} />
                    {t.socialFeed?.photo || "Photo"}
                  </ObjectUploader>
                  <ObjectUploader
                    maxNumberOfFiles={1}
                    maxFileSize={52428800}
                    allowedFileTypes={["video/*"]}
                    onGetUploadParameters={getUploadParams}
                    onComplete={(result) => handleMediaUploadComplete(result, "video")}
                    buttonVariant="ghost"
                    buttonSize="sm"
                  >
                    <Video className={`h-4 w-4 ${language === 'ar' ? 'ml-1' : 'mr-1'}`} />
                    {t.socialFeed?.video || "Video"}
                  </ObjectUploader>
                </div>
                <Button 
                  onClick={handlePost} 
                  disabled={(!newPostContent.trim() && !mediaUrl) || createPostMutation.isPending}
                  data-testid="button-post"
                >
                  <Send className={`h-4 w-4 ${language === 'ar' ? 'ml-2' : 'mr-2'}`} />
                  {createPostMutation.isPending ? (t.socialFeed?.posting || "Posting...") : (t.socialFeed?.post || "Post")}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {postsLoading ? (
          Array(5).fill(0).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))
        ) : posts.length > 0 ? (
          posts.map((post) => {
            const author = getUserById(post.authorId);
            return (
              <SocialPostCard
                key={post.id}
                post={post}
                author={author}
                currentUserId={currentUser?.id}
              />
            );
          })
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <p className="text-lg mb-2">{t.socialFeed?.noPostsYet || "No posts yet"}</p>
              <p className="text-sm">{t.socialFeed?.beFirst || "Be the first to share an update with your team!"}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
