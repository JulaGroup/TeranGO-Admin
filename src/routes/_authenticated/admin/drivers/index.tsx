import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Search,
  MoreHorizontal,
  Eye,
  Bike,
  Phone,
  Mail,
  MapPin,
  CheckCircle,
  XCircle,
  TrendingUp,
  Star,
  Edit,
  KeyRound,
  Upload,
  Loader2,
  Save,
  UserPlus,
  DollarSign,
  Clock,
  Ban,
  Trash2,
  CheckCircle2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi, getApiErrorMessage } from "@/lib/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { ProfileDropdown } from "@/components/profile-dropdown";
import { ThemeSwitch } from "@/components/theme-switch";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { VehicleIcon, vehicleLabel } from "@/components/vehicle-icon";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PasswordInput } from "@/components/password-input";
import { DriverMap } from "@/components/driver-map";
import type { Driver } from "@/lib/types";

// Cloudinary configuration
const CLOUDINARY_CLOUD_NAME = "dkpi5ij2t";
const CLOUDINARY_UPLOAD_PRESET = "unsigned_preset";

export const Route = createFileRoute("/_authenticated/admin/drivers/")({
  component: DriversPage,
});

function DriversPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreateUploading, setIsCreateUploading] = useState(false);
  // Quick suspend / reactivate confirm target
  const [statusTarget, setStatusTarget] = useState<{
    driver: Driver;
    next: "suspended" | "approved";
  } | null>(null);
  // Reset-password dialog target (replaces the old window.prompt)
  const [resetTarget, setResetTarget] = useState<Driver | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    phone: "",
    vehicleType: "BIKE",
    vehicleNumber: "",
    vehicleColor: "",
    profileImage: "",
    password: "",
    driverType: "SYSTEM",
    thirdPartyRate: "",
  });
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    vehicleType: "",
    vehicleNumber: "",
    vehicleColor: "",
    profileImage: "",
    status: "",
    driverType: "SYSTEM",
    thirdPartyRate: "",
  });

  // Fetch drivers
  const { data: driversData = [], isLoading } = useQuery({
    queryKey: ["drivers", statusFilter, typeFilter, searchQuery],
    queryFn: async () => {
      const response = await adminApi.getDrivers({
        status: statusFilter === "all" ? undefined : statusFilter,
        search: searchQuery || undefined,
        driverType: typeFilter === "all" ? undefined : typeFilter,
      });
      const driversList = Array.isArray(response?.data)
        ? response.data
        : response?.data?.data || response?.data?.drivers || [];
      return driversList;
    },
  });

  const drivers = Array.isArray(driversData) ? driversData : [];

  // Separate unfiltered fetch so the status tabs can show accurate counts
  // regardless of which status is currently selected.
  const { data: allDriversData = [] } = useQuery({
    queryKey: ["drivers", "status-counts", typeFilter],
    queryFn: async () => {
      const response = await adminApi.getDrivers({
        driverType: typeFilter === "all" ? undefined : typeFilter,
      });
      const list = Array.isArray(response?.data)
        ? response.data
        : response?.data?.data || response?.data?.drivers || [];
      return list;
    },
  });

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allDriversData.length };
    for (const d of allDriversData) {
      const s = (d.status || d.approvalStatus || "approved").toLowerCase();
      counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [allDriversData]);

  const STATUS_TABS = [
    { value: "all", label: "All" },
    { value: "approved", label: "Active" },
    { value: "pending", label: "Pending" },
    { value: "suspended", label: "Suspended" },
    { value: "rejected", label: "Rejected" },
  ];

  // Local (client-side) filtering as an extra safety net in case backend filtering is inactive
  const filteredDrivers = useMemo(() => {
    return drivers.filter((driver) => {
      // 1. Status Filter
      if (statusFilter !== "all" && statusFilter !== "") {
        const driverStatus = (
          driver.status ||
          driver.approvalStatus ||
          "approved"
        ).toLowerCase();
        if (driverStatus !== statusFilter.toLowerCase()) {
          return false;
        }
      }

      // 2. Driver Type Filter
      if (typeFilter !== "all" && typeFilter !== "") {
        if (driver.driverType !== typeFilter) {
          return false;
        }
      }

      // 3. Search Query
      if (searchQuery && searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const name = (driver.name || driver.user?.fullName || "").toLowerCase();
        const phone = (
          driver.phoneNumber ||
          driver.phone ||
          driver.user?.phone ||
          ""
        ).toLowerCase();
        const email = (driver.email || driver.user?.email || "").toLowerCase();
        const plate = (
          driver.vehicleNo ||
          driver.vehicleNumber ||
          ""
        ).toLowerCase();
        const type = (driver.vehicleType || "").toLowerCase();

        return (
          name.includes(query) ||
          phone.includes(query) ||
          email.includes(query) ||
          plate.includes(query) ||
          type.includes(query)
        );
      }

      return true;
    });
  }, [drivers, statusFilter, typeFilter, searchQuery]);

  // Create driver mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => adminApi.createDriver(data),
    onSuccess: (response: any) => {
      const data = response?.data?.data;
      const defaultPwd = data?.defaultPassword;
      toast.success(
        data?.promoted
          ? "Existing user promoted to driver — they keep their current login."
          : defaultPwd
            ? `Driver created! Default password: ${defaultPwd}`
            : "Driver created successfully",
        { duration: 8000 },
      );
      queryClient.invalidateQueries({ queryKey: ["drivers"] });
      setIsCreateOpen(false);
      setCreateForm({
        name: "",
        email: "",
        phone: "",
        vehicleType: "BIKE",
        vehicleNumber: "",
        vehicleColor: "",
        profileImage: "",
        password: "",
        driverType: "SYSTEM",
        thirdPartyRate: "",
      });
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to create driver"));
    },
  });

  // Approve driver mutation
  const approveMutation = useMutation({
    mutationFn: (driverId: string) => adminApi.approveDriver(driverId),
    onSuccess: () => {
      toast.success("Driver approved successfully");
      queryClient.invalidateQueries({ queryKey: ["drivers"] });
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to approve driver"));
    },
  });

  // Reject driver mutation
  const rejectMutation = useMutation({
    mutationFn: (driverId: string) => adminApi.rejectDriver(driverId),
    onSuccess: () => {
      toast.success("Driver rejected");
      queryClient.invalidateQueries({ queryKey: ["drivers"] });
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to reject driver"));
    },
  });

  // Update driver mutation
  const updateMutation = useMutation({
    mutationFn: ({ driverId, data }: { driverId: string; data: any }) =>
      adminApi.updateDriver(driverId, data),
    onSuccess: () => {
      toast.success("Driver updated successfully");
      queryClient.invalidateQueries({ queryKey: ["drivers"] });
      setIsEditOpen(false);
      setEditingDriver(null);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to update driver"));
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({
      driverId,
      newPassword,
    }: {
      driverId: string;
      newPassword?: string;
    }) => adminApi.resetDriverPassword(driverId, newPassword),
    onSuccess: (response: any) => {
      const tempPassword = response?.data?.data?.temporaryPassword;
      toast.success(
        tempPassword
          ? `Password reset. New password: ${tempPassword}`
          : "Driver password reset successfully",
        { duration: 10000 },
      );
      setResetTarget(null);
      setResetPwd("");
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to reset driver password"));
    },
  });

  // Suspend / reactivate a driver in one click (via the standard driver update)
  const statusMutation = useMutation({
    mutationFn: ({ driverId, status }: { driverId: string; status: string }) =>
      adminApi.updateDriver(driverId, { status }),
    onSuccess: (_data, vars) => {
      toast.success(
        vars.status === "suspended"
          ? "Driver suspended"
          : "Driver reactivated",
      );
      queryClient.invalidateQueries({ queryKey: ["drivers"] });
      setStatusTarget(null);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to update driver status"));
    },
  });

  // Permanently delete a driver
  const deleteMutation = useMutation({
    mutationFn: (driverId: string) => adminApi.deleteDriver(driverId),
    onSuccess: () => {
      toast.success("Driver deleted");
      queryClient.invalidateQueries({ queryKey: ["drivers"] });
      setDeleteTarget(null);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, "Failed to delete driver"));
    },
  });

  const handleViewDetails = (driver: Driver) => {
    navigate({
      to: "/admin/drivers/$driverId" as any,
      params: {
        driverId: ((driver as any)._id || driver.id) as string,
      } as any,
    });
  };

  const handleEditDriver = (driver: Driver) => {
    setEditingDriver(driver);
    setEditForm({
      name: driver.name || driver.user?.fullName || "",
      email: driver.email || driver.user?.email || "",
      phoneNumber:
        driver.phoneNumber || driver.phone || driver.user?.phone || "",
      vehicleType: driver.vehicleType || "BIKE",
      vehicleNumber: driver.vehicleNumber || "",
      vehicleColor: (driver as any).vehicleColor || "",
      profileImage: driver.profileImage || driver.profileImageUrl || "",
      status: (driver as any).status || "approved",
      driverType: (driver as any).driverType || "SYSTEM",
      thirdPartyRate: (driver as any).thirdPartyRate
        ? String((driver as any).thirdPartyRate)
        : "",
    });
    setIsEditOpen(true);
  };
  const handleCreateImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCreateUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
      const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
      const uploadResponse = await fetch(cloudinaryUrl, {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadResponse.json();
      if (uploadData.secure_url) {
        setCreateForm((prev) => ({
          ...prev,
          profileImage: uploadData.secure_url,
        }));
        toast.success("Image uploaded successfully");
      } else {
        throw new Error("Upload failed");
      }
    } catch (error) {
      toast.error("Failed to upload image");
    } finally {
      setIsCreateUploading(false);
    }
  };
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

      const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

      const uploadResponse = await fetch(cloudinaryUrl, {
        method: "POST",
        body: formData,
      });

      const uploadData = await uploadResponse.json();

      if (uploadData.secure_url) {
        setEditForm((prev) => ({
          ...prev,
          profileImage: uploadData.secure_url,
        }));
        toast.success("Image uploaded successfully");
      } else {
        throw new Error("Upload failed");
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("Failed to upload image");
    } finally {
      setIsUploading(false);
    }
  };

  const handleUpdateDriver = async () => {
    if (!editingDriver) return;

    try {
      const driverId = (editingDriver.id || editingDriver._id) as string;
      const normalizedThirdPartyRate =
        editForm.driverType === "THIRD_PARTY"
          ? editForm.thirdPartyRate === ""
            ? null
            : Number(editForm.thirdPartyRate)
          : null;

      await adminApi.updateDriverType(driverId, {
        driverType: editForm.driverType as "SYSTEM" | "THIRD_PARTY",
        thirdPartyRate: normalizedThirdPartyRate,
      });

      await updateMutation.mutateAsync({
        driverId,
        data: {
          ...editForm,
          thirdPartyRate: normalizedThirdPartyRate,
        },
      });
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const confirmResetPassword = () => {
    if (!resetTarget) return;
    const driverId = (resetTarget.id || (resetTarget as any)._id) as string;
    if (!driverId) {
      toast.error("Invalid driver record");
      return;
    }
    const normalized = resetPwd.trim();
    if (normalized && normalized.length < 4) {
      toast.error("Password must be at least 4 characters");
      return;
    }
    resetPasswordMutation.mutate({
      driverId,
      newPassword: normalized || undefined,
    });
  };

  const getStatusBadge = (status: string) => <StatusBadge status={status} />;

  const getAvailabilityBadge = (isAvailable: boolean, isOnline: boolean) =>
    !isOnline ? (
      <StatusBadge status="offline" />
    ) : (
      <StatusBadge status={isAvailable ? "available" : "busy"} />
    );

  return (
    <>
      <Header>
        <div className="ms-auto flex items-center gap-2">
          <ThemeSwitch />
          <ProfileDropdown />
        </div>
      </Header>

      <Main>
        <div className="space-y-6">
          {/* Header */}
          <PageHeader
            title="Drivers"
            description="Manage all delivery drivers and applications"
            icon={Truck}
            actions={
              <Button
                onClick={() => setIsCreateOpen(true)}
                className="flex items-center gap-2"
              >
                <UserPlus className="h-4 w-4" />
                Create Driver
              </Button>
            }
          />

          {/* Real-Time Driver Map */}
          <DriverMap className="mb-6" height="500px" />

          {/* Pending Approvals */}
          {(() => {
            const pending = drivers.filter(
              (d: any) =>
                (d.approvalStatus || d.status || "").toLowerCase() ===
                "pending",
            );
            if (pending.length === 0) return null;
            return (
              <Card className="border-amber-500/40 bg-amber-500/5">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                    <Clock className="h-5 w-5" />
                    Pending Approvals ({pending.length})
                  </CardTitle>
                  <CardDescription>
                    These drivers signed up and are waiting for your review
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {pending.map((driver: any) => (
                      <div
                        key={driver.id}
                        className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-sm font-bold text-amber-600 dark:text-amber-400">
                            {(driver.name || "D").substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold">{driver.name}</p>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                              <span className="flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {driver.phone}
                              </span>
                              <span>
                                {(driver.vehicleType || "BIKE").replace(
                                  "_",
                                  " ",
                                )}
                              </span>
                              {driver.signupNote && (
                                <span className="italic opacity-70">
                                  "{driver.signupNote}"
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-green-500/40 text-green-600 hover:bg-green-500/10 hover:text-green-600"
                            onClick={() => approveMutation.mutate(driver.id)}
                            disabled={approveMutation.isPending}
                          >
                            <CheckCircle className="mr-1 h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-500/40 text-red-600 hover:bg-red-500/10 hover:text-red-600"
                            onClick={() => rejectMutation.mutate(driver.id)}
                            disabled={rejectMutation.isPending}
                          >
                            <XCircle className="mr-1 h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Drivers Table */}
          <Card className="shadow-sm overflow-hidden">
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Bike className="h-4 w-4 text-primary" />
                    All Drivers ({filteredDrivers?.length || 0})
                  </CardTitle>
                  <CardDescription>
                    View and manage all registered drivers
                  </CardDescription>
                </div>
              </div>
              {/* Status filter tabs — prominent and discoverable */}
              <div className="-mx-6 mb-3 flex flex-wrap items-center gap-1 border-b px-6">
                {STATUS_TABS.map((tab) => {
                  const active = statusFilter === tab.value;
                  const count = statusCounts[tab.value] ?? 0;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`relative flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                          active
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {count}
                      </span>
                      {active && (
                        <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    placeholder="Search by name, phone, or vehicle..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9"
                  />
                </div>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-[160px] h-9">
                    <SelectValue placeholder="Filter by type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="SYSTEM">TeranGO (Salaried)</SelectItem>
                    <SelectItem value="THIRD_PARTY">Third-Party</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Loader2 className="h-8 w-8 text-muted-foreground mb-4 animate-spin opacity-50" />
                  <p className="text-sm text-muted-foreground">
                    Loading drivers...
                  </p>
                </div>
              ) : filteredDrivers && filteredDrivers.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table className="min-w-[960px]">
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead>Driver</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Vehicle</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Availability</TableHead>
                        <TableHead>Rating</TableHead>
                        <TableHead>Deliveries</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDrivers.map((driver: any) => (
                        <TableRow
                          key={driver._id || driver.id}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                <AvatarImage
                                  src={
                                    driver.profileImage || driver.profileImageUrl
                                  }
                                  alt={driver.name || driver.user?.fullName}
                                />
                                <AvatarFallback className="text-xs font-medium">
                                  {(driver.name || driver.user?.fullName || "D")
                                    .substring(0, 2)
                                    .toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium text-sm">
                                  {driver.name || driver.user?.fullName}
                                </p>
                                <p className="text-muted-foreground text-xs">
                                  ID:{" "}
                                  {(driver._id || driver.id || "N/A").substring(
                                    0,
                                    8,
                                  )}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 text-sm">
                                <Phone className="h-3 w-3 text-muted-foreground" />
                                {driver.phoneNumber ||
                                  driver.phone ||
                                  driver.user?.phone ||
                                  "N/A"}
                              </div>
                              <div className="text-muted-foreground flex items-center gap-2 text-xs">
                                <Mail className="h-3 w-3" />
                                {driver.email || driver.user?.email || "N/A"}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                <VehicleIcon type={driver.vehicleType} />
                              </span>
                              <div>
                                <p className="font-medium text-sm">
                                  {vehicleLabel(driver.vehicleType)}
                                </p>
                                <p className="text-muted-foreground text-xs">
                                  {driver.vehicleNo ||
                                    driver.vehicleNumber ||
                                    "No plate"}
                                </p>
                                {(driver.vehicleColor ||
                                  driver.vehicle_color) && (
                                  <p className="text-muted-foreground text-xs">
                                    {driver.vehicleColor ||
                                      driver.vehicle_color}
                                  </p>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                driver.driverType === "THIRD_PARTY"
                                  ? "border-amber-400 text-amber-600 bg-amber-50 dark:bg-amber-950/20"
                                  : "border-blue-400 text-blue-600 bg-blue-50 dark:bg-blue-950/20"
                              }
                            >
                              {driver.driverType === "THIRD_PARTY"
                                ? "Third-Party"
                                : "TeranGO"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(driver.status || "approved")}
                          </TableCell>
                          <TableCell>
                            {getAvailabilityBadge(
                              driver.isAvailable ?? true,
                              driver.isOnline ?? true,
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                              <span className="font-medium text-sm">
                                {driver.rating?.toFixed(1) || "N/A"}
                              </span>
                              <span className="text-muted-foreground text-xs">
                                (
                                {driver.totalRatings ||
                                  driver.orders?.length ||
                                  0}
                                )
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="font-medium text-sm">
                              {driver.totalDeliveries ||
                                driver.orders?.length ||
                                0}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleViewDetails(driver)}
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  View Details
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    navigate({
                                      to: "/admin/drivers/$driverId" as any,
                                      params: {
                                        driverId: driver._id || driver.id,
                                      } as any,
                                    })
                                  }
                                >
                                  <DollarSign className="mr-2 h-4 w-4" />
                                  Earnings &amp; Ratings
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleEditDriver(driver)}
                                >
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit Driver
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setResetPwd("");
                                    setResetTarget(driver);
                                  }}
                                >
                                  <KeyRound className="mr-2 h-4 w-4" />
                                  Reset Password
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {String(driver.status).toLowerCase() ===
                                "suspended" ? (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setStatusTarget({
                                        driver,
                                        next: "approved",
                                      })
                                    }
                                  >
                                    <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />
                                    Reactivate Driver
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() =>
                                      setStatusTarget({
                                        driver,
                                        next: "suspended",
                                      })
                                    }
                                  >
                                    <Ban className="mr-2 h-4 w-4" />
                                    Suspend Driver
                                  </DropdownMenuItem>
                                )}
                                {driver.status === "pending" && (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() =>
                                        approveMutation.mutate(
                                          driver._id || driver.id,
                                        )
                                      }
                                    >
                                      <CheckCircle className="mr-2 h-4 w-4 text-green-600" />
                                      Approve
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() =>
                                        rejectMutation.mutate(
                                          driver._id || driver.id,
                                        )
                                      }
                                      className="text-red-600"
                                    >
                                      <XCircle className="mr-2 h-4 w-4" />
                                      Reject
                                    </DropdownMenuItem>
                                  </>
                                )}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setDeleteTarget(driver)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete Driver
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Bike className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
                  <p className="text-lg font-medium">No drivers found</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Try adjusting your search or filters
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Driver Details Dialog */}
          <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
            <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader className="border-b pb-4 mb-2">
                <DialogTitle>Driver Details</DialogTitle>
                <DialogDescription>
                  Complete information about the driver
                </DialogDescription>
              </DialogHeader>
              {selectedDriver && (
                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-20 w-20">
                      <AvatarImage
                        src={
                          selectedDriver.profileImage ||
                          selectedDriver.profileImageUrl
                        }
                        alt={
                          selectedDriver.name || selectedDriver.user?.fullName
                        }
                      />
                      <AvatarFallback className="text-lg font-semibold">
                        {(
                          selectedDriver.name ||
                          selectedDriver.user?.fullName ||
                          "D"
                        )
                          .substring(0, 2)
                          .toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <h3 className="text-2xl font-bold">
                        {selectedDriver.name || selectedDriver.user?.fullName}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Driver ID:{" "}
                        {(
                          selectedDriver._id ||
                          selectedDriver.id ||
                          "N/A"
                        ).substring(0, 12)}
                      </p>
                      <div className="mt-2 flex gap-2">
                        {getStatusBadge(selectedDriver.status || "approved")}
                        {getAvailabilityBadge(
                          selectedDriver.isAvailable ?? true,
                          selectedDriver.isOnline ?? true,
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <h4 className="mb-2 font-semibold">
                        Contact Information
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Phone className="text-muted-foreground h-4 w-4" />
                          {selectedDriver.phoneNumber ||
                            (selectedDriver as any).phone ||
                            selectedDriver.user?.phone ||
                            "N/A"}
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail className="text-muted-foreground h-4 w-4" />
                          {selectedDriver.email ||
                            selectedDriver.user?.email ||
                            "N/A"}
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="mb-2 font-semibold">Performance</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          <span>
                            Rating: {selectedDriver.rating?.toFixed(1) || "N/A"}{" "}
                            (
                            {selectedDriver.totalRatings ||
                              selectedDriver.orders?.length ||
                              0}{" "}
                            reviews)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <TrendingUp className="text-muted-foreground h-4 w-4" />
                          <span>
                            Total Deliveries:{" "}
                            {selectedDriver.totalDeliveries ||
                              selectedDriver.orders?.length ||
                              0}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 text-green-600" />
                          <span>
                            Completed: {selectedDriver.completedDeliveries || 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 font-semibold">Vehicle Information</h4>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Type:</span>{" "}
                        <span className="font-medium">
                          {selectedDriver.vehicleType || "N/A"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Number:</span>{" "}
                        <span className="font-medium">
                          {selectedDriver.vehicleNumber ||
                            selectedDriver.vehicleNo ||
                            "N/A"}
                        </span>
                      </div>
                      {selectedDriver.vehicleColor && (
                        <div>
                          <span className="text-muted-foreground">Color:</span>{" "}
                          <span className="font-medium">
                            {selectedDriver.vehicleColor}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {selectedDriver.address && (
                    <div>
                      <h4 className="mb-2 font-semibold">Address</h4>
                      <div className="flex items-start gap-2 text-sm">
                        <MapPin className="text-muted-foreground mt-0.5 h-4 w-4" />
                        <div>
                          <p>{selectedDriver.address.street}</p>
                          {selectedDriver.address.city && (
                            <p className="text-muted-foreground">
                              {selectedDriver.address.city},{" "}
                              {selectedDriver.address.state}{" "}
                              {selectedDriver.address.zipCode}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedDriver.currentLocation && (
                    <div>
                      <h4 className="mb-2 font-semibold">Current Location</h4>
                      <div className="text-muted-foreground text-sm">
                        Lat:{" "}
                        {selectedDriver.currentLocation.coordinates[1].toFixed(
                          6,
                        )}
                        , Lng:{" "}
                        {selectedDriver.currentLocation.coordinates[0].toFixed(
                          6,
                        )}
                      </div>
                    </div>
                  )}

                  {selectedDriver.status === "pending" && (
                    <div className="flex gap-2 border-t pt-4">
                      <Button
                        className="flex-1"
                        onClick={() => {
                          if (selectedDriver._id || selectedDriver.id) {
                            approveMutation.mutate(
                              selectedDriver._id || selectedDriver.id!,
                            );
                          }
                          setIsDetailsOpen(false);
                        }}
                        disabled={approveMutation.isPending}
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Approve Driver
                      </Button>
                      <Button
                        variant="destructive"
                        className="flex-1"
                        onClick={() => {
                          if (selectedDriver._id || selectedDriver.id) {
                            rejectMutation.mutate(
                              selectedDriver._id || selectedDriver.id!,
                            );
                          }
                          setIsDetailsOpen(false);
                        }}
                        disabled={rejectMutation.isPending}
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Reject Driver
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Edit Driver Dialog */}
          <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
            <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader className="border-b pb-4 mb-2">
                <DialogTitle>Edit Driver</DialogTitle>
                <DialogDescription>
                  Update driver information and profile image
                </DialogDescription>
              </DialogHeader>
              {editingDriver && (
                <div className="space-y-6">
                  <div className="space-y-4">
                    {/* Profile Image Upload */}
                    <div className="flex flex-col items-center gap-4">
                      <Avatar className="h-24 w-24">
                        <AvatarImage
                          src={editForm.profileImage}
                          alt={editForm.name}
                        />
                        <AvatarFallback className="text-lg font-semibold">
                          {editForm.name.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col items-center gap-2">
                        <Label
                          htmlFor="profile-image"
                          className="cursor-pointer"
                        >
                          <div className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors">
                            {isUploading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Upload className="h-4 w-4" />
                            )}
                            {isUploading ? "Uploading..." : "Upload Image"}
                          </div>
                        </Label>
                        <Input
                          id="profile-image"
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                          disabled={isUploading}
                        />
                        <p className="text-xs text-muted-foreground text-center">
                          Upload a profile image (JPG, PNG, GIF)
                        </p>
                      </div>
                    </div>

                    {/* Basic Information */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                          placeholder="Driver full name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={editForm.email}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              email: e.target.value,
                            }))
                          }
                          placeholder="driver@example.com"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                          id="phone"
                          value={editForm.phoneNumber}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              phoneNumber: e.target.value,
                            }))
                          }
                          placeholder="+1234567890"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="status">Status</Label>
                        <Select
                          value={editForm.status}
                          onValueChange={(value) =>
                            setEditForm((prev) => ({ ...prev, status: value }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                            <SelectItem value="suspended">Suspended</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Vehicle Information */}
                    <div className="space-y-4">
                      <h4 className="font-semibold">Vehicle Information</h4>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="vehicleType">Vehicle Type</Label>
                          <Select
                            value={editForm.vehicleType}
                            onValueChange={(value) =>
                              setEditForm((prev) => ({
                                ...prev,
                                vehicleType: value,
                              }))
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select vehicle type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="BIKE">🏍️ Motorbike</SelectItem>
                              <SelectItem value="KEKE_CARGO">
                                🛺 Keke Cargo
                              </SelectItem>
                              <SelectItem value="CAR">🚗 Car</SelectItem>
                              <SelectItem value="VAN">🚐 Van</SelectItem>
                              <SelectItem value="LORRY">🚚 Lorry</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="vehicleNumber">Vehicle Number</Label>
                          <Input
                            id="vehicleNumber"
                            value={editForm.vehicleNumber}
                            onChange={(e) =>
                              setEditForm((prev) => ({
                                ...prev,
                                vehicleNumber: e.target.value,
                              }))
                            }
                            placeholder="ABC-123"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="vehicleColor">Vehicle Color</Label>
                        <Input
                          id="vehicleColor"
                          value={editForm.vehicleColor}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              vehicleColor: e.target.value,
                            }))
                          }
                          placeholder="Red, Blue, White, etc."
                        />
                      </div>
                    </div>

                    {/* Driver Type & Earnings */}
                    <div className="space-y-4">
                      <h4 className="font-semibold">
                        Driver Type &amp; Earnings
                      </h4>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Driver Type</Label>
                          <Select
                            value={editForm.driverType}
                            onValueChange={(v) =>
                              setEditForm((prev) => ({
                                ...prev,
                                driverType: v,
                              }))
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select driver type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="SYSTEM">
                                TeranGO (Salaried)
                              </SelectItem>
                              <SelectItem value="THIRD_PARTY">
                                Third-Party (Commission)
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <p className="text-muted-foreground text-xs">
                            {editForm.driverType === "SYSTEM"
                              ? "Salaried — no per-order earnings tracked."
                              : "Earns a commission % per delivery."}
                          </p>
                        </div>
                        {editForm.driverType === "THIRD_PARTY" && (
                          <div className="space-y-2">
                            <Label htmlFor="thirdPartyRate">
                              Third-Party Rate (Commission)
                            </Label>
                            <Input
                              id="thirdPartyRate"
                              type="number"
                              value={editForm.thirdPartyRate}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  thirdPartyRate: e.target.value,
                                }))
                              }
                              placeholder="e.g., 0.75 for 75%"
                            />
                            <p className="text-xs text-muted-foreground">
                              Driver gets{" "}
                              {isNaN(parseFloat(editForm.thirdPartyRate))
                                ? "0"
                                : (
                                    parseFloat(editForm.thirdPartyRate) * 100
                                  ).toFixed(0)}
                              % of the delivery fee.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 border-t pt-4">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setIsEditOpen(false)}
                        disabled={updateMutation.isPending}
                      >
                        Cancel
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={handleUpdateDriver}
                        disabled={updateMutation.isPending || isUploading}
                      >
                        {updateMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Updating...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Update Driver
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Create Driver Dialog */}
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader className="border-b pb-4 mb-2">
                <DialogTitle className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5" />
                  Create New Driver
                </DialogTitle>
                <DialogDescription>
                  Add a new driver to the system. Leave password blank to use
                  default (1234).
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5 py-2">
                {/* Profile Image */}
                <div className="flex flex-col items-center gap-3">
                  <div className="relative">
                    <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-border bg-muted flex items-center justify-center">
                      {createForm.profileImage ? (
                        <img
                          src={createForm.profileImage}
                          alt="Preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserPlus className="h-10 w-10 text-muted-foreground" />
                      )}
                    </div>
                    <label
                      htmlFor="create-profile-image"
                      className="absolute bottom-0 right-0 cursor-pointer bg-primary text-primary-foreground rounded-full p-1.5 shadow"
                    >
                      {isCreateUploading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                    </label>
                    <input
                      id="create-profile-image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleCreateImageUpload}
                      disabled={isCreateUploading}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Click the upload icon to add profile photo
                  </p>
                </div>

                {/* Name + Email */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="create-name">Full Name *</Label>
                    <Input
                      id="create-name"
                      placeholder="John Doe"
                      value={createForm.name}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="create-email">Email *</Label>
                    <Input
                      id="create-email"
                      type="email"
                      placeholder="driver@example.com"
                      value={createForm.email}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Phone + Password */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="create-phone">Phone *</Label>
                    <Input
                      id="create-phone"
                      placeholder="+220 87 712 3456"
                      value={createForm.phone}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="create-password">Password</Label>
                    <Input
                      id="create-password"
                      type="password"
                      placeholder="Leave blank for default (1234)"
                      value={createForm.password}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          password: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Vehicle Type + Vehicle Number */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="create-vehicleType">Vehicle Type *</Label>
                    <Select
                      value={createForm.vehicleType}
                      onValueChange={(value) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          vehicleType: value,
                        }))
                      }
                    >
                      <SelectTrigger id="create-vehicleType">
                        <SelectValue placeholder="Select vehicle type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BIKE">🏍️ Motorbike</SelectItem>
                        <SelectItem value="KEKE_CARGO">
                          🛺 Keke Cargo
                        </SelectItem>
                        <SelectItem value="CAR">🚗 Car</SelectItem>
                        <SelectItem value="VAN">🚐 Van</SelectItem>
                        <SelectItem value="LORRY">🚛 Lorry</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="create-vehicleNumber">Plate Number</Label>
                    <Input
                      id="create-vehicleNumber"
                      placeholder="ABC-123"
                      value={createForm.vehicleNumber}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          vehicleNumber: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Vehicle Color */}
                <div className="space-y-2">
                  <Label htmlFor="create-vehicleColor">Vehicle Color</Label>
                  <Input
                    id="create-vehicleColor"
                    placeholder="Red, Blue, White, etc."
                    value={createForm.vehicleColor}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        vehicleColor: e.target.value,
                      }))
                    }
                  />
                </div>

                {/* Driver Type & Earnings */}
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Driver Type</Label>
                      <Select
                        value={createForm.driverType}
                        onValueChange={(v) =>
                          setCreateForm((prev) => ({
                            ...prev,
                            driverType: v,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select driver type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SYSTEM">
                            TeranGO (Salaried)
                          </SelectItem>
                          <SelectItem value="THIRD_PARTY">
                            Third-Party
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-muted-foreground text-xs">
                        {createForm.driverType === "SYSTEM"
                          ? "Salaried — no per-order earnings tracked."
                          : "Earns a commission % per delivery."}
                      </p>
                    </div>
                    {createForm.driverType === "THIRD_PARTY" && (
                      <div className="space-y-2">
                        <Label htmlFor="create-thirdPartyRate">
                          Third-Party Rate (Commission)
                        </Label>
                        <Input
                          id="create-thirdPartyRate"
                          type="number"
                          value={createForm.thirdPartyRate}
                          onChange={(e) =>
                            setCreateForm((prev) => ({
                              ...prev,
                              thirdPartyRate: e.target.value,
                            }))
                          }
                          placeholder="e.g., 0.75 for 75%"
                        />
                        <p className="text-xs text-muted-foreground">
                          Driver gets{" "}
                          {isNaN(parseFloat(createForm.thirdPartyRate))
                            ? "0"
                            : (
                                parseFloat(createForm.thirdPartyRate) * 100
                              ).toFixed(0)}
                          % of the delivery fee.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="thirdPartyRate">
                        Third-Party Rate (Commission)
                      </Label>
                      <Input
                        id="thirdPartyRate"
                        type="number"
                        value={editForm.thirdPartyRate}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            thirdPartyRate: e.target.value,
                          }))
                        }
                        placeholder="e.g., 0.75 for 75%"
                      />
                      <p className="text-xs text-muted-foreground">
                        Driver gets{" "}
                        {isNaN(parseFloat(editForm.thirdPartyRate))
                          ? "0"
                          : (parseFloat(editForm.thirdPartyRate) * 100).toFixed(
                              0,
                            )}
                        % of the delivery fee.
                      </p>
                    </div>
                  </div> */}

                  <div className="flex gap-3 border-t pt-4">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setIsCreateOpen(false)}
                      disabled={createMutation.isPending}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="flex-1"
                      onClick={() => {
                        if (
                          !createForm.name ||
                          !createForm.email ||
                          !createForm.phone
                        ) {
                          toast.error("Name, email, and phone are required");
                          return;
                        }
                        const payload: any = { ...createForm };
                        if (!payload.password) delete payload.password;
                        createMutation.mutate(payload);
                      }}
                      disabled={createMutation.isPending || isCreateUploading}
                    >
                      {createMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <UserPlus className="mr-2 h-4 w-4" />
                          Create Driver
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Delete driver */}
          <ConfirmDialog
            open={!!deleteTarget}
            onOpenChange={(open) => {
              if (!open) setDeleteTarget(null);
            }}
            title="Delete this driver?"
            desc={
              <>
                <span className="font-medium text-foreground">
                  {deleteTarget?.name ||
                    deleteTarget?.user?.fullName ||
                    "This driver"}
                </span>{" "}
                will be permanently removed. This cannot be undone. If they are
                also a customer, consider suspending instead.
              </>
            }
            destructive
            confirmText="Delete driver"
            isLoading={deleteMutation.isPending}
            handleConfirm={() => {
              if (!deleteTarget) return;
              const driverId = (deleteTarget.id ||
                (deleteTarget as any)._id) as string;
              deleteMutation.mutate(driverId);
            }}
          />

          {/* Suspend / Reactivate confirm */}
          <ConfirmDialog
            open={!!statusTarget}
            onOpenChange={(open) => {
              if (!open) setStatusTarget(null);
            }}
            title={
              statusTarget?.next === "suspended"
                ? "Suspend this driver?"
                : "Reactivate this driver?"
            }
            desc={
              statusTarget?.next === "suspended"
                ? `${
                    statusTarget?.driver?.name ||
                    statusTarget?.driver?.user?.fullName ||
                    "This driver"
                  } will stop receiving new deliveries and be taken offline until you reactivate them.`
                : `${
                    statusTarget?.driver?.name ||
                    statusTarget?.driver?.user?.fullName ||
                    "This driver"
                  } will be able to go online and receive deliveries again.`
            }
            destructive={statusTarget?.next === "suspended"}
            confirmText={
              statusTarget?.next === "suspended" ? "Suspend" : "Reactivate"
            }
            isLoading={statusMutation.isPending}
            handleConfirm={() => {
              if (!statusTarget) return;
              const driverId = (statusTarget.driver.id ||
                (statusTarget.driver as any)._id) as string;
              statusMutation.mutate({
                driverId,
                status: statusTarget.next,
              });
            }}
          />

          {/* Reset password */}
          <ConfirmDialog
            open={!!resetTarget}
            onOpenChange={(open) => {
              if (!open) {
                setResetTarget(null);
                setResetPwd("");
              }
            }}
            title="Reset driver password"
            desc={`Set a new password for ${
              resetTarget?.name ||
              resetTarget?.user?.fullName ||
              "this driver"
            }, or leave it blank to auto-generate one.`}
            confirmText="Reset Password"
            isLoading={resetPasswordMutation.isPending}
            handleConfirm={confirmResetPassword}
          >
            <div className="space-y-2">
              <Label htmlFor="reset-driver-password">
                New password (optional)
              </Label>
              <PasswordInput
                id="reset-driver-password"
                value={resetPwd}
                onChange={(e) => setResetPwd(e.target.value)}
                placeholder="Leave blank to auto-generate"
                autoComplete="new-password"
              />
            </div>
          </ConfirmDialog>
        </div>
      </Main>
    </>
  );
}
